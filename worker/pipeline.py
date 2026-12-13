"""Video processing runs on the bounded worker queue, never in an HTTP handler."""
import gzip
import hashlib
import json
from pathlib import Path
from shutil import rmtree
from time import monotonic

import events
import media
import vision
from contract import validate
from sessions import LOCK, check, load, read, update, write


def prepare(folder, stop):
    source = folder / "source"
    info = media.probe(source)
    info = {k: info[k] for k in ("width", "height", "duration", "fps", "orientation")}
    validate("media", info)
    temp = folder / "work-playback.mp4"
    media.proxy(source, temp, stop.is_set)
    with LOCK:
        check(folder, stop)
        if not 0 < temp.stat().st_size <= 50*1024*1024:
            raise ValueError("Proxy size")
        temp.replace(folder / "playback.mp4")
        update(folder, stage="draft", media=info)


def geometry(config, info):
    return {**config, "aspect": info["width"]/info["height"]}


def sample(folder, config):
    # Preview across the most recent selection. Seed each role from an explicit
    # anchor, even when the other participant was chosen on a different frame.
    center = config["anchors"][-1]["time"]
    a = max(config["start"], center-1)
    b = min(config["end"], center+1)
    preview = {**config, "start": a, "end": b}
    deadline = monotonic()+90
    return [validate("frame", f) for f in vision.track(
        folder / "source", preview, lambda _: None, lambda: monotonic() > deadline)]


def cache_key(config, models):
    return hashlib.sha256(json.dumps([1, config, models], sort_keys=True).encode()).hexdigest()


def store_frames(path: Path, frames):
    # Independently readable 4-second slices, indexed in original presentation time.
    path.mkdir()
    chunks = {}
    for frame in frames:
        chunks.setdefault(int(frame["time"]//4), []).append(frame)
    for i, values in chunks.items():
        with gzip.open(path / f"{i}.gz", "wt", compresslevel=2) as stream:
            json.dump(values, stream, separators=(",", ":"), allow_nan=False)


def segment(path, start, end):
    for i in range(int(start//4), int(end//4)+1):
        block = path / f"{i}.gz"
        if block.exists():
            with gzip.open(block, "rt") as f:
                for frame in json.load(f):
                    if start <= frame["time"] <= end:
                        yield frame


def refine(source, frames, config, candidates, stop):
    # For high-rate video re-decode around peaks at *source* timestamps.
    # Reset from the last reliable near-peak tracks, never from a new detection.
    by_time = {round(f["time"], 5): f for f in frames}
    for event in candidates:
        if stop.is_set():
            break
        peak = event["peak"]
        if event["family"] == "defense":
            continue
        a, b = max(config["start"], peak-.18), min(config["end"], peak+.18)
        seed = min(frames, key=lambda f: abs(f["time"]-a))
        required = {x["role"] for x in config["anchors"]}
        if not all(seed["tracks"].get(r, {}).get("usable") for r in required):
            continue
        anchors = [{"role": r, "time": seed["time"], "box": seed["tracks"][r]["box"]} for r in required]
        window = {**config, "start": seed["time"], "end": b, "anchors": anchors, "fullRate": True}
        context = [f for f in frames if a-.08 <= f["time"] <= b+.08]
        for frame in vision.track(source, window, lambda _: None, stop.is_set):
            # The short window has its own temporary seeds. Keep identity on
            # the original timeline and never bridge an ambiguous association.
            nearby = min(context, key=lambda f: abs(f["time"]-frame["time"]))
            for role, observed in frame["tracks"].items():
                reference = nearby["tracks"].get(role)
                if not reference or not reference["usable"] or reference["trackId"] != seed["tracks"][role]["trackId"]:
                    observed.update(usable=False, points=[], flags=["ambiguous"])
                else:
                    observed["trackId"] = reference["trackId"]
            if frame["time"] > seed["time"]:
                by_time[round(frame["time"], 5)] = frame
    return [by_time[t] for t in sorted(by_time)]


def analysis_interval(previous, config):
    """Bound re-anchoring by unchanged explicit anchors, with context for association."""
    a, b = config["start"], config["end"]
    if not previous or any(previous[k] != config[k] for k in ("mode", "start", "end")):
        return a, b
    added = [x for x in config["anchors"] if x not in previous["anchors"]]
    removed = [x for x in previous["anchors"] if x not in config["anchors"]]
    if not added or removed:
        return a, b
    bounds = []
    for anchor in added:
        t = anchor["time"]
        times = [x["time"] for x in previous["anchors"] if x["role"] == anchor["role"]]
        bounds.append((max((s for s in times if s < t), default=a),
                       min((s for s in times if s > t), default=b)))
    return max(a, min(x for x, _ in bounds)-1), min(b, max(y for _, y in bounds)+1)


def assemble(state, original, config, models, corrections):
    revision = (state["report"] or {}).get("revision", 0)+1
    data = events.revise(original, corrections, geometry(config, state["media"]))
    report = dict(version=1, videoId=state["id"], revision=revision, config=config,
                  media=state["media"], models=models, corrections=corrections)
    for key in ("events", "aggregates", "coverage", "gaps"):
        report[key] = data[key]
    return validate("report", report)


def publish(folder, state, report, **extra):
    ai = "off" if state["ai"] == "off" else "stale"
    return update(folder, stage="needs_review" if report["gaps"] else "cv_ready",
                  processed=state["total"], report=report, interpretation=None,
                  ai=ai, aiMessage="", message="", **extra)


def analyze(folder, stop):
    state = update(folder, stage="decoding")
    settings = state["_config"]
    config = geometry(settings, state["media"])
    models = vision.health()["models"]
    source = folder / "source"
    key = cache_key(config, models)
    dest = folder / key
    previous = state["report"]
    edits = previous["corrections"] if previous else []
    if dest.exists():
        original = read(dest / "original.json")
    else:
        a, b = analysis_interval(previous["config"] if previous and previous["models"] == models else None, config)
        update(folder, stage="tracking", total=b-a)
        last = -1

        def progress(seconds):
            nonlocal last
            check(folder, stop)
            if seconds-last >= .5:
                update(folder, processed=max(0, min(seconds, b-a)))
                last = seconds

        frames = list(vision.track(source, {**config, "start": a, "end": b}, progress, stop.is_set))
        check(folder, stop)
        if not frames:
            raise ValueError("No frames")
        if previous and (a > settings["start"] or b < settings["end"]):
            prior = segment(folder / state["_key"], settings["start"], settings["end"])
            frames.extend(f for f in prior if not a <= f["time"] <= b)
            frames.sort(key=lambda f: f["time"])
        update(folder, stage="measuring")
        original = events.measure(frames, config)
        check(folder, stop)
        update(folder, stage="classifying")
        if state["media"]["fps"] > 30.5:
            frames = refine(source, frames, config, original["events"], stop)
            check(folder, stop)
            original = events.reconcile(original, events.measure(frames, config))
        cache = folder / "work-tracks"
        store_frames(cache, frames)
        write(cache / "original.json", original)
    report = assemble(state, original, settings, models, edits)
    with LOCK:
        check(folder, stop)
        if not dest.exists():
            cache.rename(dest)
        publish(folder, state, report, _key=key, total=config["end"]-config["start"])
        if state.get("_key") and state["_key"] != key:
            rmtree(folder / state["_key"], ignore_errors=True)
