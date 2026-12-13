"""Sparse flow from adjacent source images, independent of landmark displacement."""

import cv2
import numpy as np


def rect(box, shape):
    x, y, w, h = box
    height, width = shape[:2]
    return np.rint(np.clip([x, y, x + w, y + h], 0, 1) * [width, height, width, height]).astype(int)


def grey(image):
    h, w = image.shape[:2]
    return cv2.cvtColor(cv2.resize(image, (w // 2, h // 2), interpolation=cv2.INTER_AREA), cv2.COLOR_BGR2GRAY)


def _corners(image, box, count):
    x, y, r, b = rect(box, image.shape)
    if r - x < 3 or b - y < 3:
        return np.empty((0, 2), np.float32)
    points = cv2.goodFeaturesToTrack(image[y:b, x:r], count, 0.008, 3)
    if points is None:
        return np.empty((0, 2), np.float32)
    return points.reshape(-1, 2) + np.array([x, y], np.float32)


def _follow(prev, curr, points):
    if not len(points):
        return np.empty(0, bool), points
    opts = dict(winSize=(13, 13), maxLevel=3)
    new, status, errors = cv2.calcOpticalFlowPyrLK(prev, curr, points, None, **opts)
    back, good, _ = cv2.calcOpticalFlowPyrLK(curr, prev, new, None, **opts)
    ok = (status[:, 0] & good[:, 0]).astype(bool)
    ok &= (errors[:, 0] < 28) & (np.linalg.norm(points - back, axis=1) < 1.6)
    ok &= (new >= 0).all(axis=1) & (new < curr.shape[::-1]).all(axis=1)
    return ok, new


def _median(delta):
    return np.median(delta, axis=0).round(7).tolist()


def measure(prev, curr, tracks):
    """Exclude selected foreground from robust background motion, then sample each target."""
    flags = []
    if cv2.Laplacian(curr, cv2.CV_32F).var() < 12:
        flags.append("blur")
    if prev is None:
        return [0.0, 0.0], flags, {}
    if prev.shape != curr.shape:
        return [0.0, 0.0], ["cut"], {}
    mask = np.full_like(prev, 255)
    samples = {}
    regions = {"head": range(5), "guard": [7, 8, 9, 10], "torso": [5, 6, 11, 12], "leg": range(13, 17)}
    for role, track in tracks.items():
        x, y, r, b = rect(track["box"], prev.shape)
        mask[y:b, x:r] = 0
        samples[role] = _corners(prev, track["box"], 48)
        pts = track["points"]
        if not len(pts):
            continue
        radius = (b - y) * 0.075
        for name, indexes in regions.items():
            points = []
            for i in indexes:
                px, py, score = pts[i]
                if score < 0.35:
                    continue
                rx, ry = radius / prev.shape[1], radius / prev.shape[0]
                points.append(_corners(prev, (px - rx, py - ry, 2 * rx, 2 * ry), 5))
            if points:
                samples[(role, name)] = np.concatenate(points)
    background = cv2.goodFeaturesToTrack(prev, 135, 0.01, 9, mask=mask)
    if background is not None:
        samples["background"] = background.reshape(-1, 2)
    points = np.concatenate(list(samples.values())) if samples else np.empty((0, 2))
    valid, new = _follow(prev, curr, points)
    camera = [0.0, 0.0]
    camera_known = False
    local = {}
    offset = 0
    for key, group in samples.items():
        sl = slice(offset, offset + len(group))
        offset += len(group)
        keep = valid[sl]
        a, z = group[keep], new[sl][keep]
        delta = (z - a) / prev.shape[::-1]
        if key == "background":
            if len(a) >= 8:
                transform, inliers = cv2.estimateAffinePartial2D(a, z, ransacReprojThreshold=2.0)
                if transform is not None and inliers.sum() >= max(8, 0.5 * len(a)):
                    camera = _median(delta[inliers[:, 0].astype(bool)])
                    camera_known = True
                    if abs(np.hypot(*transform[0, :2]) - 1) > 0.022:
                        flags.append("zoom")
            continue
        if isinstance(key, tuple):
            if len(delta) >= 3:
                local[key[0]]["regionFlow"][key[1]] = _median(delta)
        else:
            local[key] = dict(flow=_median(delta) if len(delta) >= 3 else [0.0, 0.0],
                              fraction=len(delta) / max(len(group), 1), regionFlow={})
    difference = cv2.absdiff(prev, curr).mean()
    retained = valid.sum() / max(len(valid), 1)
    if not camera_known and (difference > 62 or (difference > 24 and retained < 0.20)):
        flags.append("cut")
    elif not camera_known:
        flags.append("cameraUnknown")
    return camera, flags, local
