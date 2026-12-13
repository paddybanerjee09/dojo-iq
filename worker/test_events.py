"""Controlled trajectories, not model-accuracy or calibrated contact tests."""

from copy import deepcopy
import json

import pytest

from events import measure, reconcile, revise


def config(mode="shadowboxing", **changes):
    return {"mode": mode, "stance": "orthodox", "start": 0, "end": 1.2, "anchors": [], **changes}


def person(x, direction, amount=0):
    # Frontal stick figure with 0.20 image-height torso. Left wrist moves
    # from x+0.10 to x+0.30, elbow opens along the same direction.
    points = [(0, .18)] * 5 + [
        (.04, .25), (-.04, .25), (.04 + .13 * amount, .36 - .11 * amount),
        (-.04, .36), (.10 + .20 * amount, .25), (-.01, .22),
        (.04, .45), (-.04, .45), (.05, .63), (-.05, .63), (.06, .82), (-.06, .82),
    ]
    return dict(box=[x-.12, .1, .32, .8], trackId=str(x),
                points=[[x + direction * dx, y, .95] for dx, y in points],
                flags=[], usable=True, visible=1., flow=[0., 0.], regionFlow={})


def clip(mode="shadowboxing", *, move=True, target=.5, recoil=True, camera=0., count=31):
    samples = []
    for n in range(count):
        amount = max(0., 1. - abs(n - 15)/5) if move else 0.
        tracks = {"you": person(.2, 1, amount)}
        impulse = .006 if recoil and 15 < n <= 19 else 0.
        shift = .006 * max(0, min(4, n - 15)) if recoil else 0.
        if mode in ("padwork", "bagwork"):
            tracks["bag" if mode == "bagwork" else "pad1"] = dict(
                box=[target + shift, .17, .09, .18], trackId="equipment", points=[],
                usable=True, flags=[], visible=1., flow=[impulse, 0.])
        if mode in ("padwork", "sparring"):
            tracks["holder" if mode == "padwork" else "opponent"] = person(.77, -1)
        for s in tracks.values():
            s["box"][0] += n * camera
            s["flow"][0] += camera
            for p in s["points"]:
                p[0] += n * camera
        samples.append(dict(time=n/25, tracks=tracks, flags=[], camera=[camera, 0.]))
    return samples


def analyze(frames, mode="shadowboxing", **changes):
    settings = config(mode, **changes)
    original = measure(frames, settings)
    report = revise(original, [], settings)
    json.dumps(report, allow_nan=False)
    return report


def single(frames, mode="shadowboxing", **changes):
    event, = analyze(frames, mode, **changes)["events"]
    return event


def row(result, id):
    return next(a for a in result["aggregates"] if a["id"] == id)


def test_shadow_timing_stance_and_projected_geometry():
    frames = clip()
    event = single(frames)
    assert event["actor"] == "you" and event["side"] == "left"
    assert event["subtype"] == "jab" and event["contact"] == "not_applicable"
    assert event["effect"] == "not_applicable" and event["recipient"] is None
    assert event["start"] < event["peak"] == .6 < event["end"]
    assert event["metrics"]["elbow_angle"]["value"] > 160
    assert event["metrics"]["return_time"]["unit"] == "s"
    assert event["metrics"]["stance_width"]["value"] == .6
    assert single(frames, stance="southpaw")["subtype"] == "cross"
    assert single(frames, stance="switch")["subtype"] == "straight"
    assert single(frames, stance="unknown")["subtype"] == "straight"
    assert not any(a["unit"] == "%" for a in analyze(frames)["aggregates"])


def test_no_repetitions_for_idle_panning_walking_and_bystanders():
    frames = clip(move=False, camera=.003)
    for n, f in enumerate(frames):
        f["tracks"]["bystander"] = person(.5, -1, max(0., 1 - abs(n-15)/5))
        f["tracks"]["you"]["points"][15][0] += max(0., .08 - abs(n-15)*.02)
    assert not analyze(frames)["events"]
    held = clip()
    for frame in held[16:]:
        frame["tracks"] = held[15]["tracks"]
    assert not analyze(held)["events"]


@pytest.mark.parametrize("label", ["hook", "uppercut", "front_kick", "round_kick"])
def test_path_and_joint_subtypes(label):
    frames = clip(move=False)
    for n, f in enumerate(frames):
        p = f["tracks"]["you"]["points"]
        amount = max(0., 1. - abs(n-15)/5)
        if label == "hook":
            p[7][:2] = [.24+.06*amount, .36-.22*amount]
            p[9][:2] = [.30+.16*amount, .25]
        elif label == "uppercut":
            p[7][:2] = [.24+.12*amount, .36-.14*amount]
            p[9][:2] = [.30+.02*amount, .25-.19*amount]
        else:
            p[13][:2] = [.25+.12*amount, .63-.17*amount]
            arc = .23 * amount * (1-amount) * 4 if label == "round_kick" else 0
            p[15][:2] = [.26+.26*amount-arc, .82-.35*amount]
    event = single(frames)
    assert event["subtype"] == label


def test_partial_leg_lift_needs_target_and_ankle_evidence():
    frames = clip("bagwork", move=False)
    for n, f in enumerate(frames):
        p = f["tracks"]["you"]["points"]
        amount = max(0., 1. - abs(n-15)/5)
        p[13][:2] = [.25+.12*amount, .63-.17*amount]
        p[15][:2] = [.26+.02*amount, .82-.24*amount]
        if n in (16, 17, 18):
            p[15][2] = .1
    event = single(frames, "bagwork")
    assert event["family"] == "kick" and event["contact"] == "unknown"
    assert event["strength"] == "limited" and "knee_peak_speed" in event["metrics"]
    assert "return_time" not in event["metrics"]
    for frame in frames:
        frame["tracks"]["you"]["points"][15][2] = .1
    assert not analyze(frames, "bagwork")["events"]


def test_shadowboxing_head_movement_has_no_defensive_effect():
    frames = clip(move=False)
    for n, f in enumerate(frames):
        f["tracks"]["you"]["points"][0][0] += .08 * max(0., 1 - abs(n-15)/5)
    event = single(frames)
    assert event["family"] == "defense" and event["subtype"] == "slip"
    assert event["effect"] == "not_applicable"


def test_variable_timing_trim_aspect_and_chunk_overlap():
    frames = clip()
    for n, f in enumerate(frames):
        f["time"] = 3 + f["time"] + (.005 if n % 2 else 0)
        for p in f["tracks"]["you"]["points"]:
            p[0] /= 1.8
    original = deepcopy(frames)
    event = single(frames[:18] + frames[12:], start=3, end=4.2, aspect=1.8)
    assert event["peak"] == frames[15]["time"]
    assert event["subtype"] == "jab"
    assert original == frames
    assert not analyze(frames, start=1, end=2)["events"]


def test_cut_and_unavailable_tracking_create_holes():
    frames = clip()
    frames[12]["flags"] = ["cut"]
    for f in frames[13:19]:
        f["tracks"]["you"]["usable"] = False
        f["tracks"]["you"]["flags"] = ["ambiguous"]
    result = analyze(frames)
    assert not result["events"]
    assert result["coverage"][0]["usable"] == pytest.approx(.92)
    assert result["gaps"][0]["reasons"] == ["ambiguous", "cut"]
    assert analyze(frames[:5]+frames[-5:])["gaps"][0]["reasons"] == ["no_sample"]
    assert analyze([])["coverage"][0]["usable"] == 0


def test_reconcile_new_source_gap_keeps_only_a_provisional_cue():
    settings = config("sparring")
    coarse = measure(exchange("block", True), settings)
    gap = dict(role="you", start=.47, end=.50, reasons=["ambiguous"])
    dense = dict(events=[], coverage=[], gaps=[gap])
    observed = reconcile(coarse, dense)
    cue, = observed["events"]
    assert cue["strength"] == "limited" and "provisional" in cue["provenance"]
    assert (cue["contact"], cue["region"]) == ("unknown", "unclear")
    assert cue["defenses"] == ["unknown"] and cue["effect"] == "unknown"
    assert "closest_gap" not in cue["metrics"] and "return_time" not in cue["metrics"]
    assert coarse["events"][0]["contact"] == "likely_contact" and not dense["events"]
    assert observed["gaps"] == [gap] and observed["coverage"] == []
    assert reconcile(coarse, observed) == observed  # no repeated cues
    assert reconcile(coarse, {**dense, "gaps": []})["events"] == []
    assert reconcile({**coarse, "gaps": [gap]}, dense) == dense
    assert reconcile(coarse, {**dense, "gaps": [{**gap, "role": "opponent"}]})["events"] == []


@pytest.mark.parametrize("camera", [0., .003])
def test_bag_contact_miss_and_proximity(camera):
    hit = single(clip("bagwork", camera=camera), "bagwork")
    assert hit["contact"] == "likely_contact" and hit["region"] == "bag"
    assert single(clip("bagwork", target=.68), "bagwork")["contact"] == "likely_miss"
    assert single(clip("bagwork", recoil=False, camera=camera), "bagwork")["contact"] == "unknown"


def test_existing_swing_bystander_hidden_glove_and_unknown_rate():
    moving = clip("bagwork", recoil=False)
    for n, frame in enumerate(moving):
        bag = frame["tracks"]["bag"]
        bag["box"][0] += (n - 15) * .008
        bag["flow"][0] = .008
    assert single(moving, "bagwork")["contact"] == "unknown"
    frames = clip("bagwork")
    frames[16]["tracks"]["bag"]["flags"] = ["flowUnknown"]
    assert single(frames, "bagwork")["contact"] == "unknown"
    frames = clip("bagwork")
    frames[15]["tracks"]["bag"]["flags"] = ["bystander"]
    assert single(frames, "bagwork")["contact"] == "unknown"
    frames = clip("bagwork")
    frames[15]["tracks"]["you"]["points"][9][2] = .01
    event = single(frames, "bagwork")
    assert event["contact"] == "unknown" and event["family"] == "punch"
    rate = row(analyze(frames, "bagwork"), "you-contact_rate")
    assert rate["eligible"] == 0 and rate["excluded"] == 1 and rate["value"] is None


def test_pad_contact_holder_contact_motion_and_loss():
    frames = clip("padwork")
    hit = single(frames, "padwork")
    assert (hit["recipient"], hit["contact"], hit["region"]) == ("pad1", "likely_contact", "pad")
    for i, f in enumerate(frames[:16]):
        f["tracks"]["pad1"]["box"][0] += (15-i) * .016
        f["tracks"]["pad1"]["flow"][0] = -.016
    assert single(frames, "padwork")["contact"] == "unknown"
    frames = clip("padwork", target=.75)
    for i, f in enumerate(frames):
        holder = person(.50, -1)
        for hand in (9, 10):
            holder["points"][hand][1] = .48
        holder["regionFlow"]["torso"] = [.006 if 15 < i <= 19 else 0, 0]
        f["tracks"]["holder"] = holder
    hit = single(frames, "padwork")
    assert hit["recipient"] == "holder" and hit["region"] == "torso"
    frames[15]["tracks"]["pad1"]["usable"] = False
    assert single(frames, "padwork")["contact"] == "unknown"


def exchange(motion, reactive=False):
    frames = clip("sparring")
    for i, frame in enumerate(frames):
        other = frame["tracks"]["opponent"]
        amount = max(0., 1. - abs(i-15)/5)
        if motion in ("block", "guard"):
            other["points"][9][:2] = [.5, .25 + (.13 * (1-amount) if motion == "block" else 0)]
        if motion == "slip":
            other["points"][0][:2] = [.62 - .12 * amount if reactive else .77 - .06 * amount, .25]
        for r in ("head", "guard"):
            other["regionFlow"][r] = [.006 if reactive and 15 < i <= 19 else 0, 0]
    return frames


def test_block_with_guard_contact_is_not_a_clean_scoring_claim():
    event = single(exchange("block", True), "sparring")
    assert event["defenses"] == ["block"] and event["effect"] == "guard_contact"
    assert (event["contact"], event["region"]) == ("likely_contact", "guard")
    held = single(exchange("guard", True), "sparring")
    assert held["defenses"] == ["none_observed"] and held["region"] == "guard"


@pytest.mark.parametrize("reactive, outcome", [(False, "likely_miss"), (True, "likely_contact")])
def test_slip_is_independent_of_contact(reactive, outcome):
    event = single(exchange("slip", reactive), "sparring")
    assert event["contact"] == outcome and event["defenses"] == ["slip"]


@pytest.mark.parametrize("response", ["roll", "pull", "step_away", "parry"])
def test_recipient_movement_candidates(response):
    frames = clip("sparring")
    for n, f in enumerate(frames):
        pts = f["tracks"]["opponent"]["points"]
        amount = max(0., 1 - abs(n - 15)/5)
        if response == "roll":
            pts[0][:2] = [.77-.04*amount, .18+.06*amount]
        if response == "pull":
            pts[0][0] += .06*amount
        if response == "step_away":
            for p in pts:
                p[0] += .08*amount
        if response == "parry":
            pts[9][0] -= .17*amount
    events = analyze(frames, "sparring")["events"]
    attack = next(e for e in events if e["actor"] == "you")
    assert response in attack["defenses"]


def test_kick_check_links_to_incoming_leg_only():
    frames = clip("sparring", move=False)
    for i, f in enumerate(frames):
        attacker = f["tracks"]["you"]["points"]
        defender = f["tracks"]["opponent"]["points"]
        amount = max(0., 1 - abs(i - 15)/5)
        attacker[13][:2] = [.25+.12*amount, .63-.17*amount]
        attacker[15][:2] = [.26+.26*amount, .82-.35*amount]
        defender[13][:2] = [.72-.18*amount, .63-.14*amount]
    kick = single(frames, "sparring")
    assert kick["family"] == "kick" and "check" in kick["defenses"]


def test_simultaneous_both_actors_no_default_stance_for_opponent():
    frames = clip("sparring")
    for n, f in enumerate(frames):
        f["tracks"]["opponent"] = person(.77, -1, max(0., 1-abs(n-15)/5))
    result = analyze(frames, "sparring")
    assert [(e["actor"], e["recipient"], e["subtype"]) for e in result["events"]] == [
        ("you", "opponent", "jab"), ("opponent", "you", "straight")]
    assert row(result, "you-attempts")["value"] == row(result, "opponent-attempts")["value"] == 1


def test_replay_edits_recomputes_rates_preserves_original_and_retry():
    settings = config("bagwork")
    original = measure(clip("bagwork"), settings)
    event = original["events"][0]
    edit = dict(id=event["id"], actor="you", peak=event["peak"], op="update",
                changes={"contact": "likely_miss"})
    add = dict(id="manual", actor="you", peak=.94, op="add",
               changes={"family": "kick", "subtype": "front_kick", "contact": "likely_contact"})
    result = revise(original, [edit, add], settings)
    assert event["contact"] == "likely_contact" and event["review"] == "pending"
    rate = row(result, "you-contact_rate")
    assert rate["value"] == 50 and rate["eligible"] == 2 and "1 likely contacts / 2" in rate["formula"]
    assert row(result, "you-combinations")["value"] == 1
    retry = deepcopy(original)
    retry["events"][0].update(id="you-punch-left-620000", peak=.62)
    result = revise(retry, [edit, add, {**add, "op": "remove"}], settings)
    assert row(result, "you-contact_rate")["value"] == 0
    assert row(result, "you-combinations")["value"] == 0
    assert result["events"][0]["review"] == "corrected"


def test_repetition_baseline_only_for_comparable_actions():
    original = measure(clip(), config())
    baseline = original["events"][0]
    original["events"] = []
    for i in range(6):
        event = deepcopy(baseline)
        event.update(id=f"rep-{i}", peak=.6+i)
        event["metrics"]["relative_displacement"]["value"] = [1., 1., 1., 1.1, 1.1, 1.4][i]
        original["events"].append(event)
    result = revise(original, [], config(end=7))
    assert next(a for a in result["aggregates"] if a["id"].endswith("-change"))["value"] == .1
    assert any("6 comparable" in r for r in result["events"][-1]["reasons"])
    original["events"][0]["metrics"]["shoulder_span"]["value"] = .9
    assert not any(a["id"].endswith("-change") for a in revise(original, [], config(end=7))["aggregates"])
