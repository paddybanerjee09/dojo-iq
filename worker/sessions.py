"""Private, single-process job store. Atomic metadata updates, immutable revision files."""
from concurrent.futures import ThreadPoolExecutor
from contextlib import contextmanager
import json
import os
from pathlib import Path
from shutil import rmtree
from threading import Event, RLock
from time import time
from uuid import UUID

from fastapi import HTTPException

ROOT = Path(os.environ.get("DOJO_ANALYSIS_HOME") or
            Path(os.getenv("LOCALAPPDATA", Path.home() / ".local/share")) / "DojoIQ" / "analysis-v1").resolve()
LOCK = RLock()
POOL = ThreadPoolExecutor(max_workers=1, thread_name_prefix="analysis")
ACTIVE = {}
BUSY = {"preparing", "queued", "decoding", "tracking", "measuring", "classifying"}
TTL = 24*3600


class Interrupted(Exception):
    pass


def directory(owner: UUID, video: UUID):
    return ROOT / str(owner) / str(video)


def read(path):
    return json.loads(path.read_bytes())


def write(path, data):
    pending = path.with_suffix(".tmp")
    pending.write_text(json.dumps(data, allow_nan=False, separators=(",", ":")), encoding="utf-8")
    pending.replace(path)


def load(folder):
    with LOCK:
        if not (folder / "state.json").exists():
            raise HTTPException(404, "Local analysis not found on this computer.")
        return read(folder / "state.json")


def save(folder, state):
    write(folder / "state.json", state)


def update(folder, **changes):
    with LOCK:
        state = load(folder)
        state.update(changes)
        save(folder, state)
        return state


def check(folder, stop):
    if stop.is_set() or not folder.is_dir():
        raise Interrupted()


def public(state):
    return {k: v for k, v in state.items() if not k.startswith("_")}


def cleanup(folder):
    for path in folder.glob("work-*"):
        rmtree(path) if path.is_dir() else path.unlink()


def reconcile():
    with LOCK:
        for folder in ROOT.glob("*/*"):
            if not folder.is_dir() or folder in ACTIVE:
                continue
            try:
                UUID(folder.name)
                UUID(folder.parent.name)
            except ValueError:
                continue
            state_file = folder / "state.json"
            if not state_file.exists():
                if time()-folder.stat().st_mtime > TTL:
                    rmtree(folder)
                continue
            state = load(folder)
            if not state["_submitted"] and time()-state_file.stat().st_mtime > TTL:
                rmtree(folder)
                continue
            cleanup(folder)
            if state["stage"] in BUSY:
                update(folder, stage="failed", message="Processing was interrupted. Try again.")
            if state["stage"] == "interpreting":
                update(folder, ai="failed", stage="cv_ready", aiMessage="Interpretation interrupted. Retry when ready.")


def enqueue(folder, fn):
    with LOCK:
        if folder in ACTIVE:
            raise HTTPException(409, "This session is busy.")
        stop, done = Event(), Event()
        def run():
            try:
                check(folder, stop)
                fn(folder, stop)
            except Interrupted:
                pass
            except Exception as exc:
                if not stop.is_set():
                    # Deliberately never log prompts, paths, labels, frames or decoder output.
                    print("Analysis stage failed:", type(exc).__name__, flush=True)
                    update(folder, stage="failed", message=(
                        "Couldn’t decode this recording. Check the format, length and resolution."
                        if not load(folder)["media"] else
                        "Couldn’t finish analysis. Check the model installation and retry."))
            finally:
                with LOCK:
                    try:
                        cleanup(folder)
                        if stop.is_set():
                            state = load(folder)
                            update(folder, stage="cancelled", message="Processing stopped.",
                                   ai="off" if state["ai"] == "pending" else state["ai"])
                    finally:
                        del ACTIVE[folder]
                        done.set()
        # LOCK keeps run's completion from racing registration.
        ACTIVE[folder] = stop, done, POOL.submit(run)


def stop_work(folder):
    with LOCK:
        active = ACTIVE.get(folder)
        if active:
            active[0].set()
            if active[2].cancel():
                state = load(folder)
                update(folder, stage="cancelled", message="Processing stopped.",
                       ai="off" if state["ai"] == "pending" else state["ai"])
                del ACTIVE[folder]
                active[1].set()
    if active and not active[1].wait(45):
        raise HTTPException(409, "Stopping work. Wait a moment and retry.")


@contextmanager
def idle(folder):
    with LOCK:
        if folder in ACTIVE:
            raise HTTPException(409, "Processing is in progress.")
        yield load(folder)
