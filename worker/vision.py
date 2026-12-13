"""Timed role tracking. All coordinates reference the upright source frame."""

from collections import defaultdict
from dataclasses import dataclass
from pathlib import Path

import cv2
import numpy as np
from scipy.optimize import linear_sum_assignment

import media
from inference import CONFIDENCE, health, people, pose
from motion import grey, measure, rect

HUMANS = {"you", "holder", "opponent"}


def detect(path: Path, time: float):
    return people(media.frame_at(path, time))


def _center(box):
    return np.array([box[0] + box[2] / 2, box[1] + box[3] / 2])


def _iou(a, b):
    x, y, w, h = a
    u, v, s, t = b
    overlap = max(0, min(x + w, u + s) - max(x, u)) * max(0, min(y + h, v + t) - max(y, v))
    return overlap / max(1e-8, w * h + s * t - overlap)


def _move(box, motion):
    x, y, w, h = box
    return [float(np.clip(x + motion[0], 0, 1 - w)), float(np.clip(y + motion[1], 0, 1 - h)), w, h]


def _clothing(image, box):
    # Only temporary vertical clothing bands, never persisted with the track.
    x, y, w, h = box
    histograms = []
    for top, bottom in ((0.21, 0.48), (0.48, 0.70)):
        l, t, r, b = rect((x + w * 0.23, y + h * top, w * 0.54, h * (bottom - top)), image.shape)
        patch = image[t:b, l:r]
        hist = cv2.calcHist([patch], [0, 1, 2], None, [6, 6, 6], [0, 256] * 3)
        histograms.append(hist / max(1, hist.sum()))
    return np.concatenate(histograms)


def _similarity(a, b):
    return float(np.minimum(a, b).sum() / 2)


@dataclass
class State:
    identity: str
    seen: float
    box: list
    template: np.ndarray
    velocity: np.ndarray
    points: np.ndarray | None = None
    wrist: int | None = None

    def observe(self, t, box, points=None):
        dt = abs(t - self.seen)
        if 0 < dt < 0.3:
            self.velocity = 0.65 * self.velocity + 0.35 * (_center(box) - _center(self.box)) / dt
        self.box, self.seen, self.points = box, t, points

    def observation(self, flags=(), visible=0.0):
        if self.points is not None:
            scores = self.points[:17, 2] >= CONFIDENCE
            visible = float(scores.mean())
            if visible < 0.42 or sum(scores[[5, 6, 11, 12]]) < 2:
                flags = [*flags, "hidden"]
        return dict(trackId=self.identity, box=self.box, points=self.points if self.points is not None else [],
                    flags=list(flags), usable=not flags, visible=0.0 if flags else round(visible, 4),
                    flow=[0.0, 0.0], regionFlow={})


def _cost(state, box, clothing, t, aspect):
    dt = abs(t - state.seen)
    prediction = _move(state.box, state.velocity * min(0.18, dt))
    distance = np.linalg.norm((_center(prediction) - _center(box)) * [aspect, 1]) / state.box[3]
    similarity = _similarity(state.template, clothing)
    height = min(box[3], state.box[3]) / max(box[3], state.box[3])
    if (dt > 1 or distance > 0.32 + min(dt, 0.45) or height < 0.55 or
            similarity < 0.12 or (dt > 0.25 and similarity < 0.46)):
        return 2.0
    return 0.34 * (1 - _iou(prediction, box)) + 0.34 * (1 - similarity) + 0.22 * distance + 0.1 * (1 - height)


def _pose_cost(state, points, t, aspect):
    if state.points is None:
        return 0.0
    old = state.points[[0, 5, 6, 11, 12]]
    new = points[[0, 5, 6, 11, 12]]
    visible = np.minimum(old[:, 2], new[:, 2]) >= CONFIDENCE
    if visible.sum() < 2:
        return 0.25
    delta = new[visible, :2] - old[visible, :2] - state.velocity * min(0.18, abs(t - state.seen))
    return float(np.median(np.linalg.norm(delta * [aspect, 1], axis=1)) / state.box[3])


def _associate(image, states, boxes, t):
    """One-to-one assignment, with a no-match option and margins in both directions."""
    result, assigned = {}, set()
    if not states:
        return result, assigned
    roles = list(states)
    colors = [_clothing(image, box) for box in boxes]
    costs = np.full((len(roles), len(boxes) + len(roles)), 0.62)
    poses = {}
    aspect = image.shape[1] / image.shape[0]
    for i, role in enumerate(roles):
        state = states[role]
        for j, box in enumerate(boxes):
            cost = _cost(state, box, colors[j], t, aspect)
            if cost < 0.62:
                if j not in poses:
                    poses[j] = pose(image, box)
                continuity = _pose_cost(state, poses[j], t, aspect)
                cost += 0.48 * continuity if continuity < 0.33 else 1.0
            costs[i, j] = cost
    for i, j in zip(*linear_sum_assignment(costs)):
        role, state = roles[i], states[roles[i]]
        if j >= len(boxes):
            result[role] = state.observation(["lost"])
            continue
        alternatives = [c for k, c in enumerate(costs[i, :len(boxes)]) if k != j]
        alternatives.extend(c for k, c in enumerate(costs[:, j]) if k != i)
        if min(alternatives, default=2) - costs[i, j] < 0.065:
            result[role] = state.observation(["ambiguous"])
            continue
        assigned.add(j)
        state.observe(t, boxes[j], poses[j])
        result[role] = state.observation()
    return result, assigned


def _equipment(frame, role, state, holder, t, motion, anchored):
    pad = role.startswith("pad")
    dt = abs(t - state.seen)
    if dt > 0.85:
        return state.observation(["lost"])
    fraction = motion.get("fraction", 0.0)
    predicted = _move(state.box, motion["flow"] if fraction > 0.35 else state.velocity * min(dt, 0.12))
    wrist = None
    if pad and holder and holder["usable"]:
        pts = holder["points"]
        candidates = [i for i in (9, 10) if pts[i][2] >= CONFIDENCE]
        if state.wrist is None and candidates:
            state.wrist = min(candidates, key=lambda i: np.linalg.norm(pts[i][:2] - _center(predicted)))
        if state.wrist in candidates:
            wrist = pts[state.wrist][:2]
    if anchored:
        return state.observation(visible=1.0)
    # Re-detect the marked texture around flow prediction and, for pads, the holder's wrist.
    # Never infer pad contact from the holder box or wrist alone.
    h, w = state.template.shape[:2]
    if min(h, w) < 3 or state.template.std() < 2:
        return state.observation(["hidden"])
    best, match = -1, None
    for center in ([_center(predicted)] if wrist is None else [_center(predicted), wrist]):
        cx, cy = np.rint(center * frame.shape[::-1]).astype(int)
        rx, ry = (int(w * 1.8), int(h * 1.8)) if pad else (w, int(h * 0.68))
        x, y = max(0, cx - rx), max(0, cy - ry)
        patch = frame[y:cy + ry, x:cx + rx]
        if patch.shape[0] < h or patch.shape[1] < w:
            continue
        _, score, _, (u, v) = cv2.minMaxLoc(cv2.matchTemplate(patch, state.template, cv2.TM_CCOEFF_NORMED))
        if score > best:
            best = score
            match = _move(state.box, [(x + u) / frame.shape[1] - state.box[0],
                                     (y + v) / frame.shape[0] - state.box[1]])
    if best < 0.48 and (fraction < 0.42 or dt > 0.12):
        return state.observation(["lost"])
    box = match if best >= 0.60 or fraction < 0.42 or dt > 0.12 else predicted
    if pad and holder and holder["usable"]:
        # A texture behind a lifting mitt can match the old patch. Require the
        # marked pad to stay within reach of the corresponding visible wrist.
        if wrist is None and (state.wrist is not None or fraction < 0.65):
            return state.observation(["hidden"])
        if wrist is not None and np.linalg.norm((_center(box) - wrist) / box[2:]) > 1.0:
            return state.observation(["ambiguous"])
    if best < 0.20 and not pad:
        return state.observation(["hidden"])
    state.observe(t, box)
    return state.observation(visible=max(best, fraction))


def _guard_roles(tracks):
    for left, right in (("you", "opponent"), ("you", "holder"), ("pad1", "pad2")):
        a, b = tracks.get(left), tracks.get(right)
        if a and b and a["usable"] and b["usable"] and _iou(a["box"], b["box"]) > 0.62:
            for track in (a, b):
                track.update(usable=False, visible=0.0, flags=["ambiguous"])
    holder = tracks.get("holder")
    for role in ("pad1", "pad2"):
        if role in tracks and holder and not holder["usable"]:
            tracks[role].update(usable=False, visible=0.0, flags=["hidden"])


class Tracker:
    def __init__(self):
        self.states = {}
        self.previous = None
        self.tracks = {}

    def update(self, t, image, anchors, fixed=None):
        frame = grey(image)
        camera, flags, local = measure(self.previous, frame, self.tracks)
        self.previous = frame
        if "cut" in flags:
            for state in self.states.values():
                state.seen = -1000
        result = dict(fixed or {})
        for a in anchors:
            box, role = a["box"], a["role"]
            if role in HUMANS:
                template = _clothing(image, box)
            else:
                x, y, r, b = rect(box, frame.shape)
                template = frame[y:b, x:r].copy()
            self.states[role] = State(f"{role}-{a['time']:.6f}", t, box, template, np.zeros(2))
        fresh = {a["role"] for a in anchors}
        active = {r: s for r, s in self.states.items() if r in HUMANS}
        boxes = people(image) if active or "bag" in self.states else []
        reserved = [v["box"] for role, v in result.items() if role in HUMANS and v["usable"]]
        boxes = [b for b in boxes if all(_iou(b, known) < 0.6 for known in reserved)]
        humans, used = _associate(image, active, boxes, t)
        for role in fresh & HUMANS:
            # Manual anchors also work if the detector missed this subject.
            state = active[role]
            if not humans[role]["usable"] or _iou(state.box, next(a["box"] for a in anchors if a["role"] == role)) < 0.35:
                box = next(a["box"] for a in anchors if a["role"] == role)
                state.observe(t, box, pose(image, box))
                humans[role] = state.observation()
        result.update(humans)
        for role, state in self.states.items():
            if role not in HUMANS:
                result[role] = _equipment(frame, role, state, result.get("holder"), t, local.get(role, {}), role in fresh)
        if "bag" in result:
            for j, other in enumerate(boxes):
                if j not in used and _iou(other, result["bag"]["box"]) > 0.015:
                    if "bystander" not in result["bag"]["flags"]:
                        result["bag"]["flags"].append("bystander")
        _guard_roles(result)
        for role, track in result.items():
            motion = local.get(role, {})
            track.update(flow=motion.get("flow", [0.0, 0.0]), regionFlow=motion.get("regionFlow", {}))
            if motion.get("fraction", 0) == 0:
                track["flags"].append("flowUnknown")
            if any(flag in flags for flag in ("cut", "zoom", "blur")):
                track["usable"] = False
        self.tracks = result
        return dict(time=t, tracks=result, camera=camera, flags=flags)


def _samples(path, start, end, full_rate, cancel, max_side=960):
    previous = -1
    for t, image in media.frames(path, start, end, max_side, cancel):
        slot = round(t * 30)
        if full_rate or slot != previous:
            yield t, image
        previous = slot


def track(path: Path, config: dict, progress, cancel):
    """Reverse to the trim start from each first anchor, then stream chronological frames."""
    requested, end = config["start"], config["end"]
    full_rate = config.get("fullRate", False)
    anchors = defaultdict(list)
    first = {}
    grouped = defaultdict(list)
    for a in sorted(config["anchors"], key=lambda item: item["time"]):
        grouped[a["role"]].append(a)
    if not grouped:
        raise ValueError("Select a person to track.")

    # Preview and partial reprocessing may start or end between anchors. Follow
    # from the nearest preceding one, or backwards from the first available.
    selected = []
    for values in grouped.values():
        prior = [a for a in values if a["time"] < requested]
        inside = [a for a in values if requested <= a["time"] <= end]
        selected.extend(prior[-1:] + inside or values[:1])
    start = min([requested] + [max(0, a["time"] - 0.1) for a in selected if a["time"] < requested])
    snapped = {}
    for a in selected:
        role, time = a["role"], a["time"]
        if time not in snapped:
            # Snap to the last displayed sample. Distinct anchors may coincide.
            samples = _samples(path, max(start, time - 1), time, full_rate, cancel, max_side=64)
            snapped[time] = max((t for t, _ in samples), default=start)
        at = snapped[time]
        anchors[at].append(a)
        first.setdefault(role, at)

    last = max(first.values())
    scale = (end - requested) / max(1e-6, end - start + last - start)
    back = {}
    reverse = Tracker()
    stop = last
    while stop > start:
        # Decode a bounded block with one sample of context from the preceding
        # block. The same tracker carries the exact shared frame across seams.
        begin = max(start, round(stop - (0.45 if full_rate else 2.0), 7))
        block = list(_samples(path, max(start, begin - 0.08), stop, full_rate, cancel))
        for t, image in reversed(block):
            if t < begin or (t == stop and stop != last):
                continue
            if cancel():
                raise InterruptedError("Tracking cancelled.")
            new = [a for a in anchors.get(t, []) if first[a["role"]] == t]
            result = reverse.update(t, image, new)
            if t <= end:
                back[t] = {r: v for r, v in result["tracks"].items() if t < first[r]}
            progress((last - t) * scale)
        stop = begin
    forward = Tracker()
    pending = sorted(anchors, reverse=True)
    for t, image in _samples(path, start, end, full_rate, cancel):
        new = []
        while pending and pending[-1] <= t:
            new.extend(anchors[pending.pop()])
        fixed = back.pop(t, {})
        for v in fixed.values():
            v["flags"] = [flag for flag in v["flags"] if flag != "flowUnknown"]
        result = forward.update(t, image, new, fixed)
        for value in result["tracks"].values():
            if not value["usable"]:
                value["points"] = []
            elif isinstance(value["points"], np.ndarray):
                value["points"] = value["points"].tolist()
        progress((last - start + t - start) * scale)
        if t >= requested:
            yield result
