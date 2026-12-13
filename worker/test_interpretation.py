"""Offline SDK boundary tests using invented records and an isolated job store."""

import json
from threading import Event
from types import SimpleNamespace
from unittest.mock import MagicMock

import httpx
import pytest

import interpretation as ai
import sessions


def report():
    attempt = dict(id="internal-label", actor="you", family="punch", subtype="straight",
                   side="left", contact="unknown", region="unclear", strength="limited",
                   defenses=["unknown"], visibility=.7, review="pending", peak=3.5,
                   metrics={"extension_time": {"value": .2, "unit": "s"}},
                   evidence=["private note"], provenance="private model details")
    row = dict(id="attempts", actor="you", label="Attempts", value=1, unit="events",
               eligible=1, excluded=0, eventIds=[attempt["id"]])
    return dict(revision=2, config={"mode": "sparring", "discipline": "private discipline"},
                videoId="private video id", events=[attempt, {**attempt, "id": "internal-other",
                                                             "actor": "opponent"}],
                aggregates=[row], coverage=[dict(role="you", total=6, usable=6)])


def response(**finding):
    reading = ai.Reading(
        revision=2, summary="Review the movement in context.", limitations=["View is limited."],
        findings=[{"actor": "you", "eventId": "e0", "aggregateId": "a0",
                   "interpretation": "The return path deserves review.",
                   "review": "Replay the movement with a coach.", **finding}])
    return SimpleNamespace(status="completed", output_parsed=reading)


@pytest.fixture
def sdk(tmp_path, monkeypatch):
    sessions.save(tmp_path, dict(stage="interpreting", ai="pending", report=report()))
    monkeypatch.setenv("OPENAI_API_KEY", "synthetic-test-value")
    client = MagicMock()
    client.return_value.__enter__.return_value.responses.parse.return_value = response()
    monkeypatch.setattr(ai, "OpenAI", client)
    monkeypatch.setattr(ai, "cropped_image", MagicMock(return_value="synthetic"))
    return client, client.return_value.__enter__.return_value.responses.parse


def run(path, **changes):
    ai.run(path, Event(), {"consent": True, "revision": 2, "images": False, **changes})
    return sessions.load(path)


def test_only_pseudonymous_structured_facts_leave_the_worker(sdk, tmp_path):
    client, parse = sdk
    state = run(tmp_path)
    client.assert_called_once_with(timeout=25, max_retries=0)
    request = parse.call_args.kwargs
    assert request["store"] is False and request["text_format"] is ai.Reading
    assert request["max_output_tokens"] <= 1000
    content, = request["input"][0]["content"]
    assert content["type"] == "input_text"
    assert "internal" not in content["text"] and "private" not in content["text"]
    assert json.loads(content["text"])["events"][0]["id"] == "e0"
    ai.cropped_image.assert_not_called()
    assert state["ai"] == "ready" and state["report"] == report()
    finding, = state["interpretation"]["findings"]
    assert finding["eventId"] == "internal-label" and finding["aggregateId"] == "attempts"


def test_images_have_separate_opt_in_and_bounded_count(sdk, tmp_path):
    _, parse = sdk
    data = report()
    data["events"] += [{**data["events"][0], "id": f"item{i}"} for i in range(70)]
    sessions.update(tmp_path, report=data)
    run(tmp_path, images=True)
    content = parse.call_args.kwargs["input"][0]["content"]
    assert len(json.loads(content[0]["text"])["events"]) == 24
    assert len([item for item in content if item["type"] == "input_image"]) == 2
    assert all(c.args[2]["actor"] == "you" for c in ai.cropped_image.call_args_list)


def test_cancellation_during_redaction_prevents_transmission(sdk, tmp_path):
    _, parse = sdk
    stop = Event()
    ai.cropped_image.side_effect = lambda *_: stop.set()
    with pytest.raises(sessions.Interrupted):
        ai.run(tmp_path, stop, {"consent": True, "revision": 2, "images": True})
    parse.assert_not_called()


@pytest.mark.parametrize("payload", [{"consent": False}, {"consent": None}, {"revision": 1}])
def test_opt_out_or_stale_input_makes_no_request(sdk, tmp_path, payload):
    client, _ = sdk
    assert run(tmp_path, **payload)["report"] == report()
    client.assert_not_called()


def test_missing_key_keeps_local_report(sdk, tmp_path, monkeypatch):
    monkeypatch.delenv("OPENAI_API_KEY")
    state = run(tmp_path)
    sdk[0].assert_not_called()
    assert state["ai"] == "failed" and "missing" in state["aiMessage"]
    assert state["report"] == report()


@pytest.mark.parametrize("invalid", [
    {"actor": "opponent"}, {"eventId": "bogus"}, {"aggregateId": "bogus"},
    {"actor": "opponent", "eventId": "e1"}, {"interpretation": "The attempt landed."},
    {"review": "Review 30 hits."}, {"interpretation": "Fatigue caused a slower return."},
])
def test_untrusted_claims_rejected(sdk, tmp_path, invalid):
    sdk[1].return_value = response(**invalid)
    state = run(tmp_path)
    assert state["ai"] == "failed" and state["interpretation"] is None
    assert state["stage"] == "cv_ready" and state["report"] == report()


@pytest.mark.parametrize("failure", ["refusal", "incomplete", "stale", "timeout", "rate"])
def test_api_failures_keep_report_without_fallback(sdk, tmp_path, failure):
    _, parse = sdk
    request = httpx.Request("POST", "https://example.invalid")
    if failure == "refusal":
        parse.return_value.output_parsed = None
    elif failure == "incomplete":
        parse.return_value.status = "incomplete"
    elif failure == "stale":
        parse.return_value.output_parsed.revision = 1
    elif failure == "timeout":
        parse.side_effect = ai.APITimeoutError(request=request)
    else:
        parse.side_effect = ai.RateLimitError("hidden error body",
                                              response=httpx.Response(429, request=request), body=None)
    state = run(tmp_path)
    assert state["ai"] == "failed" and state["report"] == report()
    assert state["interpretation"] is None and "hidden" not in state["aiMessage"]
    if failure == "timeout":
        assert "timed out" in state["aiMessage"]
    if failure == "rate":
        assert "rate limit" in state["aiMessage"]


def test_revision_change_while_request_in_flight(sdk, tmp_path):
    def correct(**kwargs):
        sessions.update(tmp_path, report={**report(), "revision": 3})
        return response()

    sdk[1].side_effect = correct
    state = run(tmp_path)
    assert state["ai"] == "stale" and state["interpretation"] is None
    assert state["report"]["revision"] == 3


def test_empty_findings_allowed(sdk, tmp_path):
    sdk[1].return_value.output_parsed.findings = []
    state = run(tmp_path)
    assert state["ai"] == "ready" and state["interpretation"]["findings"] == []
