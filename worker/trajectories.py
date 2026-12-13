"""Geometry in upright image-height units. Keep the source observations immutable."""

from dataclasses import dataclass
from math import degrees

import numpy as np
from scipy.signal import find_peaks


NOSE, SHOULDERS, ELBOWS, WRISTS, HIPS, KNEES, ANKLES = 0, 5, 7, 9, 11, 13, 15
MAX_GAP = .16  # seconds between reliable samples
BAD = {"cut", "zoom", "blur", "lost", "ambiguous", "hidden"}


def length(v):
    return np.linalg.norm(v, axis=-1)


def angle(a, b, c):
    ab, cb = a - b, c - b
    denom = length(ab) * length(cb)
    if denom > 1e-7:
        return degrees(np.arccos(np.clip(ab @ cb / denom, -1, 1)))


def metric(value, unit):
    return {"value": round(float(value), 3), "unit": unit}


def spans(valid, breaks):
    """Yield half-open runs of consecutive visible observations of one identity."""
    starts = np.flatnonzero(valid & (breaks | ~np.r_[False, valid[:-1]]))
    stops = np.flatnonzero(valid & np.r_[breaks[1:] | ~valid[1:], True]) + 1
    return zip(starts, stops)


def smooth(times, points, breaks):
    """Symmetric three-sample Gaussian, excluding unreliable neighbours."""
    good = np.isfinite(points[:, :, 0])
    link = good[1:] & good[:-1] & ~breaks[1:, None]
    weight = (link * np.exp(-.5 * (np.diff(times)[:, None] / .028) ** 2))[:, :, None]
    delta = np.nan_to_num(points[1:] - points[:-1]) * weight
    adjustment = np.zeros_like(points)
    total = np.ones_like(points)
    adjustment[:-1] += delta
    adjustment[1:] -= delta
    total[:-1] += weight
    total[1:] += weight
    return points + adjustment / total


class Track:
    def __init__(self, frames, role, aspect):
        self.role = role
        self.time = np.array([f["time"] for f in frames], dtype=float)
        self.units = np.array([aspect, 1.0])
        self.camera = np.array([f.get("camera", [0, 0]) for f in frames]) * self.units
        self.samples = [f["tracks"].get(role, {}) for f in frames]
        self.flags = [
            set(f.get("flags", [])) | set(s.get("flags", []))
            for f, s in zip(frames, self.samples)
        ]
        self.visibility = np.array([s.get("visible", 0) for s in self.samples])
        self.good = np.array([
            bool(s.get("usable") and v >= .3 and not flags & BAD)
            for s, flags, v in zip(self.samples, self.flags, self.visibility)
        ])
        ids = np.array([s.get("trackId") for s in self.samples])
        self.breaks = np.r_[True, (ids[1:] != ids[:-1]) | (np.diff(self.time) > MAX_GAP)]
        self.boxes = np.array([s.get("box", [0] * 4) for s in self.samples]) * np.tile(self.units, 2)
        if role in ("bag", "pad1", "pad2"):
            self.good &= (self.boxes[:, 2:] > 0).all(axis=1)
            return
        raw = np.zeros((len(frames), 17, 3))
        for i, sample in enumerate(self.samples):
            points = sample.get("points", [])[:17]
            if points:
                raw[i, :len(points)] = points
        self.confidence = raw[:, :, 2]
        self.raw = raw[:, :, :2] * self.units
        self.raw[(self.confidence < .35) | ~self.good[:, None]] = np.nan
        self.points = smooth(self.time, self.raw, self.breaks)
        self.hips = self.points[:, HIPS:HIPS + 2].mean(axis=1)
        self.shoulders = self.points[:, SHOULDERS:SHOULDERS + 2].mean(axis=1)
        sizes = length(self.shoulders - self.hips)
        self.good &= sizes > .015
        self.scale = np.full(len(frames), np.nan)
        for start, end in spans(self.good, self.breaks):
            self.scale[start:end] = np.median(sizes[start:end])
        self.view = length(self.points[:, SHOULDERS] - self.points[:, SHOULDERS + 1]) / self.scale

    def linked(self, start, end):
        return self.good[start:end + 1].all() and not self.breaks[start + 1:end + 1].any()

    def index(self, time):
        return min(len(self.time) - 1, int(np.searchsorted(self.time, time)))

    def relative(self, point, reference):
        return (self.points[:, point] - reference) / self.scale[:, None]

    def coverage(self, start, end):
        # Midpoint cells partition real elapsed time. Large holes stay unobserved.
        gaps = []

        def gap(a, b, flags):
            if b <= a:
                return
            if gaps and abs(gaps[-1]["end"] - a) < 1e-6:
                gaps[-1]["end"] = b
                gaps[-1]["reasons"] = sorted(set(gaps[-1]["reasons"]) | flags)
            else:
                gaps.append(dict(role=self.role, start=a, end=b, reasons=sorted(flags)))

        previous = start
        for i, t in enumerate(self.time):
            left = max(start, t - MAX_GAP / 2, (t + self.time[i-1]) / 2 if i else start)
            right = min(end, t + MAX_GAP / 2,
                        (t + self.time[i+1]) / 2 if i + 1 < len(self.time) else end)
            gap(previous, left, {"no_sample"})
            if not self.good[i]:
                gap(left, right, self.flags[i] or {"insufficient_visibility"})
            previous = right
        gap(previous, end, {"no_sample"})
        total = end - start
        usable = max(0., total - sum(g["end"] - g["start"] for g in gaps))
        return dict(role=self.role, total=total, usable=usable), gaps


@dataclass
class Excursion:
    start: int
    peak: int
    end: int
    baseline: np.ndarray
    distance: float
    speed: float
    returned: bool
    reference: bool
    truncated: bool


def excursions(track, relative, min_speed, min_distance):
    """Detect outbound bursts, then follow to reversal and first return.

    Sample positions are relative to a local body landmark. Every threshold
    below is in seconds, torso lengths or torso lengths per second.
    """
    times = track.time
    valid = np.isfinite(relative).all(axis=1) & track.good
    for lo, hi in spans(valid, track.breaks):
        if hi - lo < 4:
            continue
        # Velocity at sample i is measured over [i-1, i].
        step = np.diff(relative[lo:hi], axis=0, prepend=relative[lo:lo+1])
        speed = np.r_[0, length(step[1:]) / np.diff(times[lo:hi])]
        candidates, _ = find_peaks(np.r_[speed, 0], height=min_speed)
        last_peak = -1
        for j in candidates:
            if j <= last_peak:
                continue
            start = j - 1
            while (start > 0 and speed[start] > .65 and step[start] @ step[j] > 0
                   and times[lo+j] - times[lo+start-1] <= .36):
                start -= 1
            # Estimate posture from the nearest preceding low-motion interval.
            quiet = start
            while (quiet > 0 and speed[quiet] < .75
                   and times[lo+start] - times[lo+quiet-1] <= .25):
                quiet -= 1
            reference = times[lo+start] - times[lo+quiet] >= .06
            baseline = np.median(relative[lo+quiet:lo+start+1], axis=0)
            limit = min(hi, track.index(times[lo+start] + .56) + 1)
            distance = length(relative[lo+start:limit] - baseline)
            peak = j
            while peak + 1 < limit - lo:
                if distance[peak-start+1] < distance[peak-start] - .015:
                    break
                if speed[peak+1] < .5 or step[peak+1] @ step[j] < 0:
                    break
                peak += 1
            size = distance[peak-start]
            duration = times[lo+peak] - times[lo+start]
            if not min_distance <= size <= 3.8 or not .05 <= duration <= .56:
                continue
            if peak - start < 2 or speed[start+1:peak+1].max() > 23:
                continue  # teleport or single-frame landmark spike
            end = peak
            returned = False
            nearest = size
            while end + 1 < hi - lo and times[lo+end+1] - times[lo+peak] <= .75:
                end += 1
                separation = length(relative[lo+end] - baseline)
                if separation <= max(.12, size * .27):
                    returned = True
                    break
                if separation > nearest + .16 and nearest < size * .75:
                    end -= 1
                    break
                nearest = min(nearest, separation)
            truncated = peak >= hi - lo - 2
            if not truncated and nearest > size * .75:
                continue
            last_peak = peak
            yield Excursion(lo+start, lo+peak, lo+end, baseline, size,
                            speed[start+1:peak+1].max(), returned, reference, truncated)
