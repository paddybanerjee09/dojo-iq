"""Measure the four small licensed reference intervals. Never reads library sessions."""
import argparse
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Event
from time import perf_counter
from uuid import uuid4

import psutil

from contract import selection, validate
from pipeline import analyze
from sessions import load, save
import media
import vision

# Manually reviewed before running; these segments informed rule development.
EXAMPLES = [
    ("shadowboxing", "Boxing_training", 0, 9.98, .9, {"you":[.25,.25,.14,.75]}),
    ("bagwork", "Boxing_Heavy_Bag_Analysis", 0, 2, .9,
     {"you":[.56,.25,.23,.75],"bag":[.46,.23,.12,.49]}),
    ("padwork", "Thi2", 0, 3, .9,
     {"you":[.59,.25,.17,.56],"holder":[.29,.20,.16,.64],"pad1":[.35,.40,.06,.16],"pad2":[.41,.49,.04,.12]}),
    ("sparring", "Muai", 7.05, 8.95, 8.60,
     {"you":[.26,.17,.11,.54],"opponent":[.52,.17,.15,.54]}),
]


def check_example(folder, mode, name, start, end, t, boxes):
    from shutil import copyfile

    with TemporaryDirectory() as path:
        job = Path(path)
        copyfile(folder / (name+".webm.mp4"), job / "source")
        info = media.probe(job / "source")
        info.pop("codec", None)
        state = dict(id=str(uuid4()),mode=mode,report=None,media=info,total=end-start,ai="off")
        cfg = dict(mode=mode, start=start, end=end, stance="unknown", discipline="",
                   anchors=[dict(role=r,time=t,box=b) for r,b in boxes.items()])
        state["_config"] = selection(cfg, state)
        save(job, state)
        before = perf_counter()
        analyze(job, Event())
        result = validate("report", load(job)["report"])
        peak = getattr(psutil.Process().memory_info(), "peak_wset", 0)
        print(mode, round(perf_counter()-before, 2), "s, peak MiB", round(peak/2**20, 1),
              [(c["role"], c["usable"]) for c in result["coverage"]], len(result["gaps"]), "gaps",
              [(e["actor"], e["family"], e["subtype"], e["peak"], e["contact"]) for e in result["events"]], flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("folder", type=Path)
    args = parser.parse_args()
    print(vision.health(), flush=True)
    for example in EXAMPLES:
        check_example(args.folder, *example)
