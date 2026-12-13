from uuid import uuid4

from fastapi import HTTPException
import pytest

from contract import selection, validate
import sessions


def test_modes_and_selection():
    with pytest.raises(HTTPException):
        validate("mode", "fighting")
    state = dict(mode="sparring", media={"duration": 12})
    first = dict(role="you", time=5, box=[0, 0, .4, .9])
    cfg = dict(mode="sparring", start=0, end=11, stance="unknown", discipline="", anchors=[first])
    with pytest.raises(HTTPException):
        selection(cfg, state)
    cfg["anchors"].append({**first, "role": "opponent"})
    with pytest.raises(HTTPException):
        selection(cfg, state)
    cfg["anchors"][1]["box"][0] = .5
    cfg["anchors"][0]["box"] = [0, 0, .4, .9]
    assert selection(cfg, state) == cfg
    cfg["anchors"][1]["time"] = 12
    with pytest.raises(HTTPException):
        selection(cfg, state)


def test_interruption_recovery_and_isolation(tmp_path, monkeypatch):
    monkeypatch.setattr(sessions, "ROOT", tmp_path)
    uid, video = uuid4(), uuid4()
    path = sessions.directory(uid, video)
    path.mkdir(parents=True)
    sessions.save(path, dict(stage="tracking", _submitted=True))
    (path / "work-tracks").mkdir()
    sessions.reconcile()
    assert sessions.load(path)["stage"] == "failed"
    assert not (path / "work-tracks").exists()
    with pytest.raises(HTTPException):
        sessions.load(sessions.directory(uuid4(), video))
