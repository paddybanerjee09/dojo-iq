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


def test_queued_cancellation_does_not_wait_for_another_owner(tmp_path):
    from threading import Event

    first, queued = tmp_path / "first", tmp_path / "queued"
    entered, resume = Event(), Event()
    for path in (first, queued):
        path.mkdir()
        sessions.save(path, {"stage":"queued","ai":"off"})
    sessions.enqueue(first, lambda *_: (entered.set(), resume.wait(5)))
    try:
        assert entered.wait(2)
        sessions.enqueue(queued, lambda *_: pytest.fail("Cancelled queue entry ran"))
        sessions.stop_work(queued)
        assert sessions.load(queued)["stage"] == "cancelled"
        assert first in sessions.ACTIVE and queued not in sessions.ACTIVE
    finally:
        resume.set()
        sessions.stop_work(first)
