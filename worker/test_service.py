"""Run the optional end-to-end test with DOJO_TEST_BAG set to licensed bag footage."""
import os
from pathlib import Path
import subprocess
import sys
from time import monotonic, sleep
from uuid import uuid4

from fastapi.testclient import TestClient
import pytest

import sessions
from service import app
from contract import validate


@pytest.fixture
def client(monkeypatch, tmp_path):
    monkeypatch.setattr(sessions, "ROOT", tmp_path)
    token = uuid4().hex
    monkeypatch.setenv("DOJO_WORKER_TOKEN", token)
    monkeypatch.setenv("DOJO_WORKER_PORT", "8765")
    monkeypatch.delenv("OPENAI_API_KEY", raising=False)
    with TestClient(app, base_url="http://127.0.0.1:8765",
                    headers={"authorization": "Bearer "+token, "x-owner": str(uuid4())}) as api:
        yield api


def wait(client, prefix):
    deadline = monotonic()+180
    while monotonic() < deadline:
        response = client.get(prefix+"state")
        assert response.status_code == 200
        job = validate("job", response.json())
        if job["stage"] not in sessions.BUSY | {"interpreting"}:
            return job
        sleep(.2)
    pytest.fail("Job timed out")


def reopen(client, prefix):
    """Open the same directory in a fresh interpreter with a new worker credential."""
    subprocess.run([sys.executable, "-c", """
import os
from fastapi.testclient import TestClient
from service import app
with TestClient(app, base_url="http://127.0.0.1:8765", headers={
    "authorization": "Bearer "+os.environ["DOJO_WORKER_TOKEN"],
    "x-owner": os.environ["TEST_OWNER"], "x-library": "verified",
}) as api:
    prefix = os.environ["TEST_PATH"]
    state = api.get(prefix+"state").json()
    assert state["report"]["revision"] == 2 and len(state["report"]["corrections"]) == 1
    assert api.get(prefix+"frames?start=0").json()
    assert api.get(prefix+"playback", headers={"range":"bytes=32-40"}).status_code == 206
"""], cwd=Path(__file__).parent, env={
        **os.environ, "DOJO_ANALYSIS_HOME": str(sessions.ROOT), "DOJO_WORKER_TOKEN": uuid4().hex,
        "TEST_OWNER": client.headers["x-owner"], "TEST_PATH": prefix,
    }, check=True, timeout=120)


def test_bad_media_and_isolation(client):
    assert client.post("/prepare?mode=fighting", content=b"bad").status_code == 422
    assert client.post("/prepare?mode=bagwork", content=b"bad", headers={"authorization": ""}).status_code == 404
    assert client.get("/health", headers={"origin": "https://example.org"}).status_code == 404
    assert client.get("/health", headers={"host": "public.example.org"}).status_code == 404
    prefix = "/" + client.post("/prepare?mode=bagwork", content=b"bad").json()["id"] + "/"
    assert wait(client, prefix)["stage"] == "failed"
    assert client.get(prefix+"state", headers={"x-owner":str(uuid4())}).status_code == 404
    assert client.delete(prefix+"discard").is_success
    assert client.get(prefix+"state").status_code == 404


@pytest.mark.skipif(not os.getenv("DOJO_TEST_BAG"), reason="Supply licensed bag fixture")
def test_real_pipeline(client):
    source = Path(os.environ["DOJO_TEST_BAG"])
    result = client.post("/prepare?mode=bagwork", content=source.read_bytes())
    assert result.is_success
    prefix = "/" + result.json()["id"] + "/"
    assert wait(client, prefix)["stage"] == "draft"
    assert client.get(prefix+"playback", headers={"Range": "bytes=0-1023"}).status_code == 206
    assert client.get(prefix+"detect?time=0.9").json()
    cfg = {"mode":"bagwork", "start":0, "end":2, "discipline":"Boxing", "stance":"unknown",
           "anchors":[{"time":.9,"role":"you","box":[.56,.25,.23,.75]},
                      {"time":.9,"role":"bag","box":[.46,.23,.12,.49]}]}
    test = client.post(prefix+"preview", json=cfg)
    assert test.is_success, test.text[:160]
    assert any(f["tracks"]["you"]["usable"] for f in test.json())
    assert client.post(prefix+"validate", json=cfg).is_success
    client.headers["x-library"] = "verified"
    # The library insert succeeded but its response was lost. Resume the
    # confirmed draft after re-opening, then simulate duplicate submission.
    assert client.post(prefix+"retry", json={}).is_success
    assert client.post(prefix+"start", json=cfg).is_success
    state = wait(client, prefix)
    assert state["report"] and state["report"]["revision"] == 1, state["message"]
    assert client.get(prefix+"frames?start=0").json()
    assert client.get(prefix+"step?time=0.9").json()
    print("Detected events:", [(e["peak"], e["subtype"], e["contact"]) for e in state["report"]["events"]])
    assert client.get(prefix+"playback", headers={"x-library":""}).status_code == 404
    for action in ("state", "frames?start=0", "playback", "detect?time=0", "step?time=0"):
        assert client.get(prefix+action, headers={"x-owner":str(uuid4())}).status_code == 404
    change = dict(revision=1, edit=dict(op="add", id=str(uuid4()), peak=1.7, actor="you",
                  changes={"contact":"likely_miss", "family":"punch", "side":"left", "subtype":"hook"}))
    assert client.post(prefix+"correct", json=change).json()["report"]["revision"] == 2
    reopen(client, prefix)
    assert client.post(prefix+"correct", json=change).status_code == 409
    assert client.post(prefix+"interpret", json={"revision":2,"consent":False,"images":False}).status_code == 422
    assert client.post(prefix+"interpret", json={"revision":2,"consent":True,"images":False}).is_success
    assert wait(client, prefix)["ai"] == "failed"
    assert client.post(prefix+"retry", json={}).is_success
    report = wait(client, prefix)["report"]
    assert report["revision"] == 3 and report["corrections"] == [change["edit"]]
    cfg["anchors"].append({"role":"you","time":.45,"box":[.56,.25,.23,.75]})
    assert client.post(prefix+"retry", json={"revision":3,"config":cfg}).is_success
    assert client.post(prefix+"cancel").is_success
    assert wait(client, prefix)["stage"] == "cancelled"
    assert not list(sessions.ROOT.glob("*/*/work-*"))
    assert client.delete(prefix+"delete").is_success
    assert client.post(prefix+"retry", json={}).status_code == 404
    assert not list(sessions.ROOT.glob("*/*"))


def test_remote_cleanup_does_not_discard_unsubmitted_selections(client):
    from uuid import UUID
    root = sessions.directory(UUID(client.headers["x-owner"]), uuid4())
    root.mkdir(parents=True)
    sessions.save(root, {"_submitted":False,"stage":"draft"})
    endpoint = "/"+root.name+"/purge"
    headers = {"x-library":"verified"}
    assert client.delete(endpoint, headers=headers).status_code == 409
    assert root.exists()
    sessions.update(root, _submitted=True)
    assert client.delete(endpoint).status_code == 404
    assert client.delete(endpoint, headers=headers).is_success
    assert not root.exists()
