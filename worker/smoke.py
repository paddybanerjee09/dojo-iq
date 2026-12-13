"""Exercise installed models. --fixture also downloads one licensed non-private test clip."""

import argparse
import hashlib
import json
from pathlib import Path
from tempfile import TemporaryDirectory
from time import perf_counter
from urllib.request import Request, urlopen

import psutil

import media
import vision


def fixture(folder):
    print("Boxing training, Evworo, CC BY-SA 3.0. https://commons.wikimedia.org/wiki/File:Boxing_training.webm")
    url = "https://upload.wikimedia.org/wikipedia/commons/5/5a/Boxing_training.webm"
    with urlopen(Request(url, headers={"User-Agent": "DojoIQ/1.0 (local vision check)"}), timeout=90) as response:
        data = response.read(5_713_341)
    if hashlib.sha256(data).hexdigest() != "2dd4c6269c120978630b1a1e1fd3819b53d75b02dd1b9a6e34a5e9e9de966430":
        raise RuntimeError("Unexpected fixture checksum")
    path = folder / "training.webm"
    path.write_bytes(data)
    return path


def check(path):
    print(json.dumps(media.probe(path)))
    candidates = vision.detect(path, 0.9)
    if len(candidates) < 2:
        raise RuntimeError("Expected people in the licensed clip.")
    config = dict(start=0, end=2, mode="shadowboxing", anchors=[
        dict(role="you", box=[0.25, 0.25, 0.14, 0.75], time=0.9)])
    start = perf_counter()
    frames = list(vision.track(path, config, lambda _: None, lambda: False))
    elapsed = perf_counter() - start
    good = [f for f in frames if f["tracks"]["you"]["usable"] and len(f["tracks"]["you"]["points"]) == 23]
    if len(good) < 30 or good[0]["time"] >= 0.9 or good[-1]["time"] <= 0.9:
        raise RuntimeError("Insufficient body and foot landmarks around the anchor.")
    print(json.dumps(dict(candidates=len(candidates), frames=len(frames), usable=len(good),
                          trackingSeconds=round(elapsed, 3),
                          peakWorkingSetMiB=round(psutil.Process().memory_info().peak_wset / 2**20, 1))))


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    modes = parser.add_mutually_exclusive_group(required=True)
    modes.add_argument("--health", action="store_true", help="Verify checksums and run both models locally.")
    modes.add_argument("--fixture", action="store_true", help="Track a licensed 1080p shadowboxing clip.")
    args = parser.parse_args()
    health = vision.health()
    print(json.dumps(health))
    if not health["ready"]:
        raise SystemExit("Check the worker setup and model files.")
    if args.fixture:
        with TemporaryDirectory() as root:
            check(fixture(Path(root)))
