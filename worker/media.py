"""Decode presentation timestamps and display orientation, never frame-number time."""

import math
from contextlib import contextmanager
from pathlib import Path
import subprocess
import time

import av
import cv2
import imageio_ffmpeg

MAX_SECONDS = 600
MAX_SIZE = 1 << 30
PROXY_LIMIT = 49 << 20


def _dimensions(width, height):
    short, long = sorted((width, height))
    if short < 64 or short > 2160 or long > 4096 or long > 5 * short:
        raise ValueError("Choose a video between 64 pixels and 4096 × 2160, in either orientation.")


@contextmanager
def _open(path: Path):
    if not path.is_file() or not 0 < path.stat().st_size <= MAX_SIZE:
        raise ValueError("Choose a local video up to 1 GiB.")
    # Pin the demuxer before libavformat sees the file. No playlist, URL or
    # external QuickTime data references are allowed.
    try:
        with path.open("rb") as fp:
            signature = fp.read(12)
            fp.seek(0)
            if signature[:4] == bytes.fromhex("1a45dfa3"):
                fmt = "matroska"
            elif signature[4:8] in (b"ftyp", b"moov", b"wide", b"mdat", b"free"):
                fmt = "mov"
            else:
                raise ValueError("Choose an MP4, MOV or WebM video.")
            opts = {"protocol_whitelist": "", "probesize": "8000000", "analyzeduration": "5000000"}
            with av.open(fp, format=fmt, options=opts) as video:
                if len(video.streams.video) != 1:
                    raise ValueError("Choose a file with one video track.")
                stream = video.streams.video[0]
                _dimensions(stream.codec_context.width, stream.codec_context.height)
                if stream.codec_context.name not in {"h264", "hevc", "vp8", "vp9", "av1", "mpeg4", "prores"}:
                    raise ValueError("Unsupported codec. Export a standard H.264 MP4.")
                stream.codec_context.thread_count = 3
                stream.codec_context.options = {"max_pixels": str(4096 * 2160)}
                yield video, stream
    except av.FFmpegError:
        raise ValueError("Could not decode video. Export a standard H.264 MP4.") from None


def probe(path: Path) -> dict:
    with _open(path) as (video, stream):
        frame = next(video.decode(stream), None)
        if frame is None or frame.pts is None or frame.is_corrupt:
            raise ValueError("Missing a decodable first frame with presentation time.")
        duration = float(stream.duration * stream.time_base if stream.duration else (video.duration or 0) / av.time_base)
        fps = float(stream.average_rate or stream.guessed_rate or 0)
        # Some phone and WebM muxers write the time-base denominator as
        # nominal fps. Check actual PTS before rejecting an implausible rate.
        if not 1 <= fps <= 120.1:
            times = [frame.time]
            for sample in video.decode(stream):
                if sample.time is not None and sample.time > times[-1]:
                    times.append(sample.time)
                if len(times) == 25:
                    break
            if len(times) > 1:
                fps = (len(times) - 1) / (times[-1] - times[0])
        if not 0 < duration <= MAX_SECONDS or not 1 <= fps <= 120.1:
            raise ValueError("Choose up to 10 minutes at 1–120 fps with readable timing.")
        orientation = frame.rotation % 360
        if orientation not in (0, 90, 180, 270) or stream.sample_aspect_ratio not in (None, 1):
            raise ValueError("Export a square-pixel recording with a standard display rotation.")
        w, h = frame.width, frame.height
        _dimensions(w, h)
        if orientation in (90, 270):
            w, h = h, w
        return dict(width=w, height=h, duration=duration, fps=fps,
                    orientation=orientation, codec=stream.codec_context.name)


def frames(path: Path, start: float, end: float, max_side: int = 960, cancel=None):
    """Upright BGR frames with source PTS in seconds, relative to the first video frame."""
    with _open(path) as (video, stream):
        origin = stream.start_time
        if origin is None:
            first = next(video.decode(stream), None)
            if first is None or first.pts is None:
                raise ValueError("No readable timestamps.")
            origin = first.pts
            video.seek(origin, stream=stream)
        if start > 0:
            video.seek(origin + int(start / stream.time_base), stream=stream)
        previous = -math.inf
        deadline = time.monotonic() + max(180, 15 * (end - start))
        for count, frame in enumerate(video.decode(stream)):
            if cancel and cancel():
                raise InterruptedError("Decoding cancelled.")
            if time.monotonic() > deadline:
                raise TimeoutError("Decoding timed out.")
            if count > 120 * MAX_SECONDS or frame.pts is None or frame.is_corrupt:
                raise ValueError("Invalid source frames or timing.")
            t = round(float((frame.pts - origin) * stream.time_base), 7)
            if t > end:
                break
            if t < start or t <= previous:
                continue
            previous = t
            _dimensions(frame.width, frame.height)
            ratio = min(1.0, max_side / max(frame.width, frame.height))
            image = frame.reformat(round(frame.width * ratio), round(frame.height * ratio), "bgr24").to_ndarray()
            rotation = frame.rotation % 360
            if rotation:
                image = cv2.rotate(image, {90: cv2.ROTATE_90_COUNTERCLOCKWISE,
                                           180: cv2.ROTATE_180, 270: cv2.ROTATE_90_CLOCKWISE}[rotation])
            yield t, image


def frame_at(path: Path, time: float, max_side: int = 960):
    # The browser displays the frame at or immediately before the seek time.
    result = None
    for t, image in frames(path, max(0, time - 1), time + 1, max_side):
        if t > time and result is not None:
            break
        result = image
        if t >= time:
            break
    if result is None:
        raise ValueError("Could not read a frame at that time.")
    return result


def proxy(source: Path, dest: Path, cancel) -> None:
    """Create a silent, metadata-free, upright VFR H.264 copy below the storage ceiling."""
    if cancel():
        raise InterruptedError("Video processing cancelled.")
    info = probe(source)
    rate = min(4_000_000, int(PROXY_LIMIT * 8 * 0.86 / info["duration"]))
    side = 1280 if rate >= 1_500_000 else 854
    vf = (f"setpts=PTS-STARTPTS,scale='min(iw,{side})':'min(ih,{side})':"
          "force_original_aspect_ratio=decrease:force_divisible_by=2,setsar=1")
    command = [
        imageio_ffmpeg.get_ffmpeg_exe(), "-v", "error", "-xerror", "-nostdin", "-y",
        "-protocol_whitelist", "file", "-format_whitelist", "mov,matroska,webm,mp4,m4a,3gp,3g2,mj2",
        "-max_pixels", str(4096 * 2160), "-threads", "3", "-i", str(source.resolve()),
        "-map", "0:v:0", "-an", "-sn", "-dn", "-map_metadata", "-1", "-map_chapters", "-1",
        "-vf", vf, "-c:v", "libx264", "-threads", "4", "-preset", "veryfast", "-pix_fmt", "yuv420p",
        "-fps_mode", "passthrough", "-enc_time_base", "demux", "-crf", "22",
        "-maxrate", str(rate), "-bufsize", str(rate * 2), "-movflags", "+faststart",
        "-t", str(MAX_SECONDS), "-frames:v", str(120 * MAX_SECONDS), "-f", "mp4", str(dest.resolve()),
    ]
    try:
        deadline = time.monotonic() + max(120, info["duration"] * 5)
        with subprocess.Popen(command, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL) as proc:
            try:
                while proc.poll() is None:
                    if cancel():
                        raise InterruptedError("Video processing cancelled.")
                    if time.monotonic() > deadline:
                        raise TimeoutError("Transcoding timed out.")
                    time.sleep(0.1)
            finally:
                if proc.poll() is None:
                    proc.kill()
        if proc.returncode or dest.stat().st_size >= PROXY_LIMIT:
            raise ValueError("Playback copy failed or was too large. Try a shorter H.264 clip.")
        output = probe(dest)
        if abs(output["duration"] - info["duration"]) > max(0.2, 2 / info["fps"]):
            raise ValueError("Video timing could not be preserved.")
    except Exception:
        dest.unlink(missing_ok=True)
        raise
