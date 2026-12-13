"""Single local FastAPI worker. Only the authenticated Next server has the launch secret."""
import asyncio
from contextlib import asynccontextmanager, suppress
import hmac
import os
from shutil import disk_usage, rmtree
from threading import Lock
from uuid import UUID, uuid4

from fastapi import Body, FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import FileResponse, JSONResponse

import interpretation
import pipeline
import vision
from contract import selection, validate
from sessions import (ACTIVE, LOCK, ROOT, directory, enqueue, idle, load, public, read,
                      reconcile, save, stop_work, update)

LIMIT = 1024**3
PREVIEW = Lock()


@asynccontextmanager
async def lifecycle(app):
    ROOT.mkdir(mode=0o700, parents=True, exist_ok=True)
    reconcile()

    async def sweep():
        while True:
            await asyncio.sleep(3600)
            await asyncio.to_thread(reconcile)

    task = asyncio.create_task(sweep())
    yield
    task.cancel()
    with suppress(asyncio.CancelledError):
        await task
    for folder in list(ACTIVE):
        stop_work(folder)


app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None, lifespan=lifecycle)


@app.exception_handler(RequestValidationError)
async def validation_error(request, exc):
    return JSONResponse({"detail": "Invalid analysis request."}, 422)


@app.middleware("http")
async def protect(request: Request, call_next):
    token = os.environ.get("DOJO_WORKER_TOKEN", "")
    if (len(token) < 32 or request.headers.get("origin") or
            request.headers.get("host") != "127.0.0.1:" + os.environ.get("DOJO_WORKER_PORT", "8765")
            or not hmac.compare_digest(request.headers.get("authorization", ""), "Bearer "+token)):
        return JSONResponse({"detail": "Unavailable."}, 404)
    if request.url.path != "/health":
        try:
            request.state.owner = UUID(request.headers["x-owner"])
        except (ValueError, KeyError):
            return JSONResponse({"detail": "Unavailable."}, 404)
    response = await call_next(request)
    response.headers["Cache-Control"] = "private, no-store"
    return response


@app.get("/health")
def health():
    return vision.health()


@app.post("/prepare")
async def upload(request: Request, mode: str):
    validate("mode", mode)
    length = request.headers.get("content-length", "")
    if not length.isdigit() or not 0 < int(length) <= LIMIT:
        raise HTTPException(413, "Choose a video under 1 GiB.")
    if disk_usage(ROOT).free < int(length)+512*1024**2:
        raise HTTPException(507, "Free some local disk space before continuing.")
    video = uuid4()
    folder = directory(request.state.owner, video)
    folder.mkdir(mode=0o700, parents=True)
    try:
        size = 0
        with (folder / "source").open("xb") as out:
            async with asyncio.timeout(360):
                async for chunk in request.stream():
                    size += len(chunk)
                    if size > int(length):
                        raise HTTPException(413, "Video exceeds the limit.")
                    out.write(chunk)
        if size != int(length):
            raise HTTPException(400, "Incomplete recording.")
        state = dict(id=str(video), stage="preparing", mode=mode, media=None, message="",
                     report=None, ai="off", aiMessage="", interpretation=None, processed=0,
                     total=0, _submitted=False)
        with LOCK:
            save(folder, state)
            enqueue(folder, pipeline.prepare)
        return {"id": str(video)}
    except BaseException:
        rmtree(folder, ignore_errors=True)
        raise


def access(request, video):
    folder = directory(request.state.owner, video)
    state = load(folder)
    if state["_submitted"] and request.headers.get("x-library") != "verified":
        raise HTTPException(404, "Recording unavailable.")
    return folder, state


@app.get("/{video}/state")
def status(request: Request, video: UUID):
    _, state = access(request, video)
    return public(state)


@app.get("/{video}/playback")
def playback(request: Request, video: UUID):
    folder, state = access(request, video)
    if not state["media"]:
        raise HTTPException(409, "No playback yet.")
    return FileResponse(folder / "playback.mp4", media_type="video/mp4")


@app.get("/{video}/frames")
def frames(request: Request, video: UUID, start: float):
    folder, state = access(request, video)
    if not state.get("_key") or not 0 <= start <= 601:
        raise HTTPException(404, "Segment unavailable.")
    return list(pipeline.segment(folder / state["_key"], max(0, start-.5), start+4.2))


@app.get("/{video}/detect")
def detect(request: Request, video: UUID, time: float):
    folder, state = access(request, video)
    if not state["media"] or not 0 <= time <= state["media"]["duration"]+.01:
        raise HTTPException(422, "Select another frame.")
    with PREVIEW:
        return vision.detect(folder / "source", time)


@app.get("/{video}/step")
def step(request: Request, video: UUID, time: float):
    folder, state = access(request, video)
    if not 0 <= time <= state["media"]["duration"]+.1:
        raise HTTPException(422, "Time out of range.")
    return [t for t, _ in pipeline.media.frames(
        folder / "playback.mp4", max(0, time-1.1), time+1.1, max_side=64)]


@app.post("/{video}/preview")
def preview(request: Request, video: UUID, config: dict = Body()):
    folder, state = access(request, video)
    selection(config, state)
    with PREVIEW:
        try:
            return pipeline.sample(folder, pipeline.geometry(config, state["media"]))
        except InterruptedError:
            raise HTTPException(409, "Preview timed out. Mark the subjects closer together in time.") from None


@app.post("/{video}/validate")
def before_upload(request: Request, video: UUID, config: dict = Body()):
    with LOCK:
        folder, state = access(request, video)
        selection(config, state)
        if not state["_submitted"]:
            update(folder, _config=config)
        return state["media"]


def queue(folder, config):
    update(folder, stage="queued", _config=config, _submitted=True,
           message="", processed=0, total=config["end"]-config["start"])
    enqueue(folder, pipeline.analyze)
    return {"ok": True}


@app.post("/{video}/start")
def start(request: Request, video: UUID, config: dict = Body()):
    with LOCK:
        folder, state = access(request, video)
        selection(config, state)
        if state["_submitted"]:
            if state["_config"] == config:
                return {"ok": True}
            raise HTTPException(409, "This recording has already been submitted.")
        if state["stage"] != "draft" or request.headers.get("x-library") != "verified":
            raise HTTPException(409, "Finish saving your recording.")
        return queue(folder, config)


def revision(state, data):
    if not state["report"] or data["revision"] != state["report"]["revision"]:
        raise HTTPException(409, "The report changed. Reload it before continuing.")


@app.post("/{video}/retry")
def retry(request: Request, video: UUID, data: dict = Body()):
    folder, _ = access(request, video)
    with idle(folder) as state:
        if data:
            validate("reprocess", data)
            revision(state, data)
            config = selection(data["config"], state)
            old = state["report"]["config"]
            if any(old[k] != config[k] for k in old if k != "anchors"):
                raise HTTPException(422, "Only anchors can be changed on this recording.")
        else:
            if "_config" not in state or request.headers.get("x-library") != "verified":
                raise HTTPException(409, "Save the recording first.")
            config = state["_config"]
        return queue(folder, config)


@app.post("/{video}/correct")
def correct(request: Request, video: UUID, data: dict = Body()):
    validate("correct", data)
    folder, _ = access(request, video)
    with idle(folder) as state:
        revision(state, data)
        report = state["report"]
        config = report["config"]
        edit = data["edit"]
        event = next((e for e in report["events"] if e["id"] == edit["id"]), None)
        if (not config["start"] <= edit["peak"] <= config["end"] or
                (edit["actor"] == "opponent" and config["mode"] != "sparring") or
                (edit["op"] == "add" and event) or
                (edit["op"] != "add" and (not event or event["actor"] != edit["actor"]
                                           or abs(event["peak"]-edit["peak"]) > .01))):
            raise HTTPException(422, "Choose an event within this recording.")
        edits = [*report["corrections"], edit]
        original = read(folder / state["_key"] / "original.json")
        result = pipeline.assemble(state, original, config, report["models"], edits)
        return public(pipeline.publish(folder, state, result))


@app.post("/{video}/interpret")
def interpret(request: Request, video: UUID, data: dict = Body()):
    validate("optIn", data)
    folder, _ = access(request, video)
    with idle(folder) as state:
        revision(state, data)
        update(folder, stage="interpreting", ai="pending", aiMessage="", interpretation=None)
        enqueue(folder, lambda path, stop: interpretation.run(path, stop, data))
        return {"ok": True}


@app.post("/{video}/cancel")
def cancel(request: Request, video: UUID):
    folder, _ = access(request, video)
    stop_work(folder)
    return public(load(folder))


@app.delete("/{video}/{operation}")
def erase(request: Request, video: UUID, operation: str):
    if operation == "delete" and request.headers.get("x-library") == "verified" and not directory(request.state.owner, video).exists():
        return {"ok": True}
    folder, state = access(request, video)
    if operation == "purge" and state["_submitted"] and request.headers.get("x-library") == "verified":
        operation = "delete"
    if operation != ("delete" if state["_submitted"] or request.headers.get("x-library") == "verified" else "discard"):
        raise HTTPException(409, "Use the library to delete a saved recording.")
    stop_work(folder)
    with idle(folder) as current:
        if state["_submitted"] != current["_submitted"]:
            raise HTTPException(409, "The recording changed. Reload and retry.")
        try:
            rmtree(folder)
        except OSError:
            raise HTTPException(409, "Close playback, then retry deletion.") from None
    return {"ok": True}
