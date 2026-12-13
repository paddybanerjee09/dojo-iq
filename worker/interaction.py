"""Conservative 2D contact evidence and independent recipient movement rules."""

import numpy as np

from trajectories import ANKLES, HIPS, KNEES, NOSE, WRISTS, length, metric


def _segment_distance(point, a, b):
    ab = b - a
    return length(point - (a + ab * np.clip((point - a) @ ab / max(ab @ ab, 1e-8), 0, 1)))


def _regions(target, i, point):
    """Surface distance, anatomical region and representative position."""
    if target.role in ("bag", "pad1", "pad2"):
        box = target.boxes[i]
        center = box[:2] + .5 * box[2:]
        d = length(point - np.clip(point, box[:2], box[:2] + box[2:]))
        yield d, "bag" if target.role == "bag" else "pad", center
        return

    scale = target.scale[i]
    p = target.raw[i]
    yield length(point - p[NOSE]) - .21 * scale, "head", p[NOSE]
    top, hip = target.shoulders[i], target.hips[i]
    width = np.clip(.5 * target.view[i], .20, .42) * scale
    yield _segment_distance(point, top, hip) - width, "torso", (top + hip) / 2
    for side in (0, 1):
        wrist = p[WRISTS + side]
        yield length(point - wrist) - .14 * scale, "guard", wrist
        knee = p[KNEES + side]
        for joint in (HIPS + side, ANKLES + side):
            yield _segment_distance(point, p[joint], knee) - .13 * scale, "leg", knee


def _visible(target, left, right):
    return (target.linked(left, right)
            and target.visibility[left:right+1].min() >= .5
            and not any({"cameraUnknown", "bystander"} & s for s in target.flags[left:right+1]))


def _reaction(target, region, i, direction, scale):
    """Test for an image-motion change AFTER closest approach, along the
    incoming path. Optical flow and boundary displacement must agree. Do not
    count two views of an overlapping box as independent positive evidence.
    """
    time = target.time
    left = target.index(time[i] - .145)
    right = target.index(time[i] + .105)
    if (time[i] - time[left] < .065 or time[right] - time[i] < .06
            or not _visible(target, left, right)):
        return False
    equipment = region in ("bag", "pad")
    flow = []
    for k in range(left+1, right+1):
        sample = target.samples[k]
        if equipment and "flowUnknown" in target.flags[k]:
            return False
        motion = sample.get("flow") if equipment else sample.get("regionFlow", {}).get(region)
        if motion is None:
            return False
        flow.append((motion * target.units - target.camera[k]) / scale)
    flow = np.asarray(flow)
    before, after = flow[:i-left], flow[i-left:]
    prev = before.sum(axis=0) / (time[i] - time[left])
    post = after.sum(axis=0) / (time[right] - time[i])
    # A moving holder or an already swinging bag must not explain the impulse.
    if equipment and length(prev) > (.52 if region == "pad" else .8):
        return False
    if post @ direction < .4 or (post - prev) @ direction < .42:
        return False
    if equipment:
        centers = target.boxes[:, :2] + .5 * target.boxes[:, 2:]
        change = centers[right] - centers[i] - target.camera[i+1:right+1].sum(axis=0)
        if change @ direction < .03 * scale:
            return False
    return True


def _defenses(defender, actor, point, onset, peak, family):
    """Observe timed responses without using the contact decision."""
    time = actor.time
    lo, hi = max(onset, actor.index(time[peak] - .27)), actor.index(time[peak] + .09)
    if not defender.linked(lo, hi) or time[peak] - time[lo] < .06:
        return ["unknown"], []
    scale = defender.scale[peak]
    incoming = actor.raw[peak, point]
    head = defender.points[:, NOSE]
    hip = defender.hips
    raised = defender.shoulders[peak, 1] + .4 * scale
    high = incoming[1] < raised
    away = np.sign(hip[lo, 0] - actor.hips[lo, 0])
    actions, clues = [], []
    if high and np.isfinite(head[lo:hi+1]).all():
        movement = (head - hip) / scale
        dx, dy = movement[peak] - movement[lo]
        if dy > .18 and movement[peak, 1] - movement[hi, 1] > .07 and abs(dx) > .07:
            actions.append("roll")
        elif dx * away > .22 and dy < .10:
            actions.append("pull")
        elif abs(dx) > .16 or dy > .18:
            actions.append("slip")
    for side in (0, 1):
        wrist = defender.points[:, WRISTS + side]
        if np.isfinite(wrist[lo:peak+1]).all():
            near = length(wrist[peak] - incoming) / scale
            change = ((wrist[peak] - hip[peak]) - (wrist[lo] - hip[lo])) / scale
            if near < .5:
                if change[1] < -.21:
                    actions.append("block")
                elif abs(change[0]) > .23 and abs(change[0]) > 1.4 * abs(change[1]):
                    actions.append("parry")
                elif length(change) < .14:
                    clues.append("A hand was already in the incoming path.")
        if family == "kick":
            knee = defender.points[:, KNEES + side]
            lift = (knee[lo, 1] - hip[lo, 1] - knee[peak, 1] + hip[peak, 1]) / scale
            if lift > .35 and length(knee[peak] - incoming) < .65 * scale:
                actions.append("check")
    foot = defender.points[:, ANKLES:ANKLES+2, 0]
    if not any("cameraUnknown" in s for s in defender.flags[lo:peak+1]):
        camera = defender.camera[lo+1:peak+1, 0].sum()
        step = (foot[peak] - foot[lo] - camera) * away
        if (hip[peak, 0] - hip[lo, 0] - camera) * away > .2 * scale and np.any(step > .28 * scale):
            actions.append("step_away")
    if actions:
        clues.append("Recipient movement coincided with the approach. Its effect is uncertain.")
    joints = [WRISTS, WRISTS + 1, NOSE] if high else [WRISTS, WRISTS + 1, KNEES, KNEES+1]
    clear = np.isfinite(defender.points[lo:hi+1, joints]).all()
    return list(dict.fromkeys(actions)) or ["none_observed" if clear else "unknown"], clues


def _holder_leads(holder, pad, start, peak, scale):
    """Discard an apparent interaction driven by a holder presenting a pad."""
    if not _visible(holder, start, peak):
        return True
    camera = holder.camera[start+1:peak+1].sum(axis=0)
    shift = holder.shoulders[peak] - holder.shoulders[start] - camera
    centers = pad.boxes[:, :2] + .5 * pad.boxes[:, 2:]
    relative = centers[peak] - centers[start] - camera - shift
    return length(shift) > .15 * scale or length(relative) > .18 * scale


def assess(event, tracks, mode, point, onset, peak, partial):
    """Attach recipient, contact, target and observed responses to one attempt."""
    if mode == "shadowboxing":
        return
    actor = tracks[event["actor"]]
    time = actor.time
    scale = actor.scale[peak]
    event.update(contact="unknown", region="unclear")
    if mode == "sparring":
        opponent = "you" if actor.role == "opponent" else "opponent"
        targets = [tracks[opponent]]
        event.update(recipient=opponent, effect="unknown")
        event["defenses"], clues = _defenses(targets[0], actor, point, onset, peak, event["family"])
        event["evidence"].extend(clues)
    elif mode == "bagwork":
        targets = [tracks["bag"]]
        event["recipient"] = "bag"
    else:
        targets = [tracks[k] for k in ("pad1", "pad2", "holder") if k in tracks]
    # Search the incoming path and the first moments of recoil, not just one
    # frame at maximal extension. A hidden glove invalidates the outcome.
    left = max(onset, actor.index(time[peak] - .14))
    right = actor.index(time[peak] + .095)
    path = actor.raw[left:right+1, point]
    if (partial or not _visible(actor, left, right) or time[right] - time[peak] < .055
            or time[peak] - time[left] < .045 or not np.isfinite(path).all()):
        event["reasons"].append("The limb or camera was unclear across closest approach.")
        return
    if not all(_visible(t, left, right) for t in targets):
        flags = set().union(*(s for target in targets for s in target.flags[left:right+1]))
        event["reasons"].append("Another person reached the bag." if "bystander" in flags
                                else "Target tracking or camera motion was unclear.")
        return
    # The closest region for each target is chosen from measured boundaries.
    approaches = []
    for target in targets:
        for i in range(left, right + 1):
            for distance, region, _ in _regions(target, i, actor.raw[i, point]):
                if np.isfinite(distance):
                    approaches.append((max(0., distance / scale), i, region, target.role))
    if not approaches:
        event["reasons"].append("No target boundary was visible.")
        return
    separation, i, region, role = min(approaches)
    event["metrics"]["closest_gap"] = metric(separation, "torso lengths")
    event["metrics"]["closest_approach"] = metric(time[i], "s")
    if mode == "padwork":
        event["recipient"] = role
    if separation >= .32:
        # A partial body skeleton cannot establish clear separation.
        for target in targets:
            if target.role in ("holder", "opponent", "you"):
                relevant = [NOSE, WRISTS, WRISTS+1]
                if event["family"] == "kick":
                    relevant += [KNEES, KNEES+1, ANKLES, ANKLES+1]
                if not np.isfinite(target.raw[left:right+1, relevant]).all():
                    event["reasons"].append("A possible contact region was obscured.")
                    return
        event.update(contact="likely_miss")
        event["evidence"].append("A projected gap remained through the visible approach and recoil.")
        if mode == "sparring" and event["defenses"][0] not in ("none_observed", "unknown"):
            event["effect"] = "visible_separation"
        return
    if separation > .17:
        event["reasons"].append("The projected gap is within the margin of landmark error.")
        return
    target = tracks[role]
    if region in ("bag", "pad"):
        if region == "pad" and _holder_leads(tracks["holder"], target, left, i, scale):
            event["reasons"].append("Pad presentation or holder motion may explain the approach.")
            return
    elif mode == "padwork":
        if any(d < .2 and r == "pad" for d, _, r, _ in approaches):
            event["reasons"].append("The pad and holder overlap in this view.")
            return
    camera = actor.camera[onset+1:i+1].sum(axis=0)
    travel = actor.raw[i, point] - actor.raw[onset, point] - camera
    if length(travel) < .27 * scale:
        event["reasons"].append("No clear incoming path toward the target.")
        return
    direction = travel / length(travel)
    if not _reaction(target, region, i, direction, scale):
        event["reasons"].append("Proximity alone, without a distinct target reaction, is inconclusive.")
        return
    event.update(contact="likely_contact", region=region)
    event["evidence"].append("Local image motion changed along the incoming path after close approach.")
    if mode == "sparring":
        if region == "guard":
            event["effect"] = "guard_contact"
        elif event["defenses"][0] not in ("none_observed", "unknown"):
            event["effect"] = "contact_observed"
