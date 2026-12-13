"""Temporal rules over timestamped, explicitly selected tracks."""

from copy import deepcopy
from math import atan2, degrees

import numpy as np

from event_summary import revise
from interaction import assess
from trajectories import (ANKLES, ELBOWS, HIPS, KNEES, NOSE, SHOULDERS, WRISTS,
                          Track, angle, excursions, length, metric)

__all__ = ["measure", "reconcile", "revise"]


def _label(family, joint, delta, curve, elevated, side, stance):
    """Only resolve a subtype where the projected path and joint agree."""
    x, y = abs(delta[0]), delta[1]
    if family == "kick":
        if joint is not None and joint > 132 and x > .55:
            if curve >= .18:
                return "round_kick", "The ankle followed a sweeping arc as the knee opened."
            return "front_kick", "The lifted ankle followed a direct path with an open knee."
    elif joint is not None:
        if joint >= 138 and curve < .16 and x > abs(y) * .9:
            name = "straight"
            if side != "unknown" and stance in ("orthodox", "southpaw"):
                lead = "left" if stance == "orthodox" else "right"
                name = "jab" if side == lead else "cross"
            return name, "The elbow opened along a direct path." + (
                " Lead and rear use the selected stance." if name != "straight" else "")
        if joint < 142 and -y > max(.35, x * 1.15):
            return "uppercut", "A bent arm moved upward with a rising elbow."
        if joint < 142 and elevated and x > abs(y) * 1.2:
            return "hook", "A raised, bent elbow accompanied a lateral sweep."
    return "unknown", "The projected path supports the family but leaves the subtype unclear."


def _event(track, burst, family, subtype, side, stance, evidence):
    a, b, c = burst.start, burst.peak, burst.end
    time = track.time
    p, scale = track.points[b], track.scale[b]
    torso = track.shoulders[b] - track.hips[b]
    metrics = {
        "relative_displacement": metric(burst.distance, "torso lengths"),
        "peak_speed": metric(burst.speed, "torso lengths/s"),
        "extension_time": metric(time[b] - time[a], "s"),
        "torso_inclination": metric(degrees(atan2(abs(torso[0]), -torso[1])), "°"),
        "shoulder_span": metric(track.view[b], "torso lengths"),
    }
    width = length(p[ANKLES] - p[ANKLES+1]) / scale
    if np.isfinite(width):
        metrics["stance_width"] = metric(width, "torso lengths")
    reasons = []
    if burst.returned and burst.reference:
        metrics["return_time"] = metric(time[c] - time[b], "s")
    else:
        reasons.append("A full return to a stable pre-action posture was not visible.")
    if burst.truncated:
        reasons.append("The end of the movement was obscured or outside the selected range.")
    if subtype == "unknown":
        reasons.append("Check the movement label in replay.")
    return dict(
        id=f"{track.role}-{family}-{side}-{round(time[b] * 1000000)}",
        actor=track.role, recipient=None, start=float(time[a]), peak=float(time[b]), end=float(time[c]),
        family=family, subtype=subtype, side=side, stance=stance,
        contact="not_applicable", region="not_applicable", defenses=["not_applicable"],
        effect="not_applicable", evidence=[evidence], strength="moderate",
        metrics=metrics, review="pending", reasons=reasons,
        visibility=round(float(track.visibility[a:c+1].mean()), 3), provenance="projected-motion-v1",
    )


def _attempts(track, tracks, mode, stance, family, offset):
    kick = family == "kick"
    root, middle, tip = (HIPS, KNEES, ANKLES) if kick else (SHOULDERS, ELBOWS, WRISTS)
    root, middle, tip = root + offset, middle + offset, tip + offset
    relative = track.relative(tip, track.points[:, root])
    for burst in excursions(track, relative, 2.35 if kick else 1.95, .74 if kick else .46):
        start, peak = burst.start, burst.peak
        # A return toward a tucked arm or trailing foot is not a new attempt.
        p, p0 = track.points[peak], track.points[start]
        scale = track.scale[peak]
        delta = relative[peak] - burst.baseline
        reach = length(relative[peak])
        joint = angle(p[root], p[middle], p[tip])
        rise = ((p0[middle, 1] - p0[root, 1]) - (p[middle, 1] - p[root, 1])) / scale
        elevated = relative[peak, 1] < .15 and p[middle, 1] - p[root, 1] < .25 * scale
        if kick:
            if delta[1] > -.53 or relative[peak, 1] > 1.18 or abs(delta[0]) < .36:
                continue
            if not np.isfinite(rise) or rise < .16 or reach < .80:
                continue
        else:
            # Reject arm swing during walking, hand-to-face adjustments,
            # and isolated wrist jitter without supporting elbow motion.
            if reach < .68 or relative[peak, 1] > .59 or delta[1] > .64:
                continue
            elbow_shift = length((p[middle]-p[root]) - (p0[middle]-p0[root])) / scale
            hand_from_head = length(p[tip] - p[NOSE]) / scale
            if hand_from_head < .29 or elbow_shift < .12 or not np.isfinite(elbow_shift):
                continue
            if abs(delta[0]) < .31 and not (delta[1] < -.36 and rise > .19):
                continue
            if length(burst.baseline) > reach + .15:
                continue
        path = relative[start:peak+1] - burst.baseline
        curve = np.max(np.abs(path[:, 0] * delta[1] - path[:, 1] * delta[0])) / burst.distance
        side = ("left", "right")[offset]
        if track.confidence[start:peak+1, [root, middle, tip]].mean() < .49:
            side = "unknown"
        name, clue = _label(family, joint, delta, curve, elevated, side, stance)
        if name == "uppercut" and rise < .16:
            continue
        event = _event(track, burst, family, name, side, stance, clue)
        label = "knee" if kick else "elbow"
        if joint is not None:
            event["metrics"][label + "_angle"] = metric(joint, "°")
            angles = [angle(q[root], q[middle], q[tip]) for q in track.points[start:peak+1]]
            valid = [v for v in angles if v is not None]
            if len(valid) >= 3:
                event["metrics"][label + "_range"] = metric(max(valid) - min(valid), "°")
        assess(event, tracks, mode, tip, start, peak, burst.truncated)
        if event["reasons"] or side == "unknown" or event["visibility"] < .6:
            event["strength"] = "limited"
        yield event


def _shadow_defense(track, stance):
    # Only name movement. There is no attacker and hence no defensive effect.
    head = track.relative(NOSE, track.hips)
    for burst in excursions(track, head, 1., .22):
        if not burst.returned or not burst.reference:
            continue
        delta = head[burst.peak] - burst.baseline
        if delta[1] > .23 and abs(delta[0]) > .08:
            label, clue = "roll", "The head dipped laterally and returned relative to the hips."
        elif abs(delta[0]) > .2:
            label, clue = "slip", "The head moved sideways relative to the hips and returned."
        else:
            continue
        yield _event(track, burst, "defense", label, "unknown", stance, clue)
    for side in (0, 1):
        wrist = track.relative(WRISTS + side, track.shoulders)
        for burst in excursions(track, wrist, 1.25, .35):
            p = track.points[burst.peak]
            gap = length(p[WRISTS + side] - p[NOSE]) / track.scale[burst.peak]
            if (gap < .29 and wrist[burst.peak, 1] - burst.baseline[1] < -.31
                    and burst.returned and burst.reference):
                yield _event(track, burst, "defense", "block", ("left", "right")[side], stance,
                             "A hand rose toward the face and returned. A cover is possible.")


def _partial_kicks(track, tracks, mode, stance, attempts):
    """Retain an interrupted knee lift only when a target and rising lower
    leg are visible before the ankle disappears. Never infer a foot position,
    a return time, a contact outcome or an exact subtype across that gap.
    """
    if mode == "sparring":
        target = tracks["opponent" if track.role == "you" else "you"]
    else:
        target = tracks["bag" if mode == "bagwork" else "pad1"]
    for side in (0, 1):
        hip = track.points[:, HIPS + side]
        knee = track.relative(KNEES + side, hip)
        ankle = track.relative(ANKLES + side, hip)
        for burst in excursions(track, knee, 2.5, .38):
            a, b = burst.start, burst.peak
            if not target.good[b] or knee[b, 1] - burst.baseline[1] > -.32:
                continue
            if any(e["family"] == "kick" and abs(e["peak"] - track.time[b]) < .4 for e in attempts):
                continue
            x, _, width, _ = target.boxes[b]
            toward = np.sign(x + .5 * width - hip[b, 0])
            if knee[b, 0] * toward < .38:
                continue
            stop = track.index(track.time[b] + .12)
            if np.isfinite(ankle[b:stop+1]).all() or not track.linked(a, b):
                continue
            visible = ankle[a:b+1][np.isfinite(ankle[a:b+1, 0])]
            if len(visible) < 2 or visible[0, 1] - visible[-1, 1] < .05:
                continue
            if not (visible[-1, 1] < 1.1 or
                    (burst.truncated and knee[b, 1] < .38 and knee[b, 0] * toward > .55)):
                continue
            event = _event(track, burst, "kick", "unknown", "unknown", stance,
                           "The knee rose toward the target as the ankle lifted out of view.")
            # These are the measured knee excursion and speed, not the foot's.
            metrics = event["metrics"]
            for name in ("relative_displacement", "peak_speed", "extension_time"):
                metrics["knee_" + name] = metrics.pop(name)
            metrics.pop("return_time", None)
            event.update(end=event["peak"], strength="limited", contact="unknown",
                         region="unclear", recipient=target.role if mode != "padwork" else None)
            event["reasons"] = ["Partial movement only. Check for a step or check instead of a kick.",
                                "The ankle was obscured. The marker shows the visible knee lift."]
            if mode == "sparring":
                event.update(defenses=["unknown"], effect="unknown")
            yield event


def measure(frames, config):
    """Extract immutable observations. Call revise to derive the reviewed report."""
    mode, start, end = config["mode"], config["start"], config["end"]
    roles = {"shadowboxing": ["you"], "bagwork": ["you", "bag"],
             "sparring": ["you", "opponent"], "padwork": ["you", "holder", "pad1"]}[mode]
    if mode == "padwork" and any(a["role"] == "pad2" for a in config.get("anchors", [])):
        roles.append("pad2")
    # Process each presentation timestamp once, including overlapping chunks.
    samples = {}
    for f in frames:
        if start <= f["time"] <= end:
            samples[f["time"]] = f
    frames = [samples[t] for t in sorted(samples)]
    events, coverage, gaps = [], [], []
    if not frames:
        for role in roles:
            coverage.append(dict(role=role, usable=0, total=end-start))
            gaps.append(dict(role=role, start=start, end=end, reasons=["no_sample"]))
    else:
        tracks = {r: Track(frames, r, config.get("aspect", 1.)) for r in roles}
        for role, track in tracks.items():
            observation, missing = track.coverage(start, end)
            coverage.append(observation)
            gaps.extend(missing)
            if role not in ("you", "opponent"):
                continue
            stance = config.get("stance", "unknown") if role == "you" else "unknown"
            attempts = []
            for family in ("punch", "kick"):
                for side in (0, 1):
                    attempts.extend(_attempts(track, tracks, mode, stance, family, side))
            events.extend(attempts)
            if mode == "shadowboxing":
                events.extend(_shadow_defense(track, stance))
            else:
                events.extend(_partial_kicks(track, tracks, mode, stance, attempts))
    selected = []
    for event in sorted(events, key=lambda e: e["peak"]):
        # Suppress overlapping windows of the same movement, never the other actor.
        if any(old["actor"] == event["actor"] and old["family"] == event["family"]
               and old["side"] == event["side"] and event["peak"] - old["peak"] < .16
               for old in selected[-8:]):
            continue
        selected.append(event)
    return dict(events=selected, coverage=coverage, gaps=gaps)


def reconcile(coarse, dense):
    """Keep a first-pass cue for replay if extra source frames expose a gap.

    Never override a denser observation, infer missing positions or preserve
    the first pass's contact verdict across an interval of lost visibility.
    """
    events = list(dense["events"])
    for prior in coarse["events"]:
        if prior["family"] not in ("punch", "kick") or not prior["metrics"]:
            continue
        if any(other["actor"] == prior["actor"] and
               (abs(other["peak"] - prior["peak"]) < .18 or
                max(other["start"], prior["start"]) < min(other["peak"], prior["peak"]))
               for other in events):
            continue
        # A gap affecting only the target, or occurring after extension,
        # cannot explain the disappearance of the actor's movement.
        role = prior["actor"]
        for gap in dense["gaps"]:
            left = max(gap["start"], prior["start"])
            right = min(gap["end"], prior["peak"])
            if gap["role"] != role or left >= right:
                continue
            if not any(old["role"] == role and old["start"] <= left and old["end"] >= right
                       for old in coarse["gaps"]):
                break
        else:
            continue
        cue = deepcopy(prior)
        cue.update(strength="limited", review="pending", provenance="projected-motion-v1 provisional",
                   evidence=prior["evidence"][:1],
                   reasons=["Provisional first pass. Extra frames revealed a tracking gap during the movement.",
                            "Review the marker. Recovery and outcome could not be verified."])
        for metric_name in ("closest_gap", "closest_approach", "return_time"):
            cue["metrics"].pop(metric_name, None)
        if prior["contact"] != "not_applicable":
            cue.update(contact="unknown", region="unclear")
        if prior["defenses"] != ["not_applicable"]:
            cue.update(defenses=["unknown"], effect="unknown")
        events.append(cue)
    return {**dense, "events": sorted(events, key=lambda e: e["peak"])}
