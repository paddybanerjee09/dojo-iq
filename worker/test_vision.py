"""Controlled media and association tests. Run smoke.py --fixture separately for real weights."""

import subprocess

import cv2
import numpy as np
import pytest

import inference
import media
import motion
import vision


def ffmpeg(*args):
    subprocess.run([media.imageio_ffmpeg.get_ffmpeg_exe(), "-v", "error", "-nostdin", "-y", *args],
                   check=True, timeout=30)


@pytest.fixture
def vfr(tmp_path):
    path = tmp_path / "test.mov"
    ffmpeg("-f", "lavfi", "-i", "testsrc2=s=320x180:r=60", "-t", "2",
           "-vf", "select='not(mod(n,3))+between(n,23,42)'", "-fps_mode", "passthrough",
           "-c:v", "libx264", "-pix_fmt", "yuv420p", path)
    return path


def test_proxy_rotation_preserves_vfr_and_display_pixels(vfr, tmp_path):
    source = tmp_path / "portrait.mov"
    ffmpeg("-display_rotation", "90", "-i", vfr, "-c", "copy", source)
    info = media.probe(source)
    assert (info["width"], info["height"], info["orientation"]) == (180, 320, 90)
    playback = tmp_path / "playback.mp4"
    media.proxy(source, playback, lambda: False)
    assert media.probe(playback)["orientation"] == 0
    a = list(media.frames(source, 0, 2, 160))
    b = list(media.frames(playback, 0, 2, 160))
    pts = [t for t, _ in a]
    assert len(set(np.diff(pts).round(3))) > 1
    np.testing.assert_allclose(pts, [t for t, _ in b], atol=0.001)
    assert a[0][1].shape == (160, 90, 3)
    assert cv2.absdiff(a[0][1], b[0][1]).mean() < 8
    np.testing.assert_array_equal(media.frame_at(source, 0.505, 160), next(im for t, im in a if t == 0.5))
    assert len(list(vision._samples(source, 0, 2, False, lambda: False))) < len(a)


def test_reject_playlist_and_cancel(vfr, tmp_path):
    source = tmp_path / "bad.mp4"
    source.write_bytes(b"#EXTM3U\nhttps://example.invalid/test")
    with pytest.raises(ValueError):
        media.probe(source)
    with pytest.raises(InterruptedError):
        next(media.frames(vfr, 0, 2, cancel=lambda: True))
    calls = iter([False, True])
    dest = tmp_path / "work.mp4"
    with pytest.raises(InterruptedError):
        media.proxy(vfr, dest, lambda: next(calls))
    assert not dest.exists()


def test_missing_weights_and_cpu_fallback(monkeypatch, tmp_path):
    inference._models.cache_clear()
    monkeypatch.setattr(inference, "CACHE", tmp_path)
    assert not vision.health()["ready"]
    monkeypatch.setattr(inference, "verified", lambda *_: True)

    def unavailable(path, device):
        if device != "cpu":
            raise RuntimeError("No accelerator")
        return "cpu"

    monkeypatch.setattr(inference, "_load", unavailable)
    assert inference._models("1") == ("cpu", "cpu")
    inference._models.cache_clear()


def test_background_motion_and_camera_quality():
    image = np.random.default_rng(1).integers(0, 220, (200, 300), dtype=np.uint8)
    shifted = np.roll(image, (2, 4), axis=(0, 1))
    camera, flags, _ = motion.measure(image, shifted, {})
    np.testing.assert_allclose(camera, [4 / 300, 2 / 200], atol=0.001)
    assert not flags
    assert "cut" in motion.measure(image, np.zeros_like(image), {})[1]
    assert "blur" in motion.measure(None, np.ones_like(image), {})[1]
    zoom = cv2.warpAffine(image, cv2.getRotationMatrix2D((150, 100), 0, 1.05), (300, 200))
    assert "zoom" in motion.measure(image, zoom, {})[1]


def _pose(image, box):
    x, y = vision._center(box)
    return np.array([[x, y, .9]] * 23)


def test_crossing_and_occlusion_prevent_role_swap(monkeypatch):
    monkeypatch.setattr(vision, "pose", _pose)
    tracker = vision.Tracker()
    background = np.random.default_rng(2).integers(0, 140, (200, 300, 3), dtype=np.uint8)
    assigned = []
    for n in range(31):
        t = n / 25
        image = background.copy()
        red, blue = [.10 + .02*n, .1, .20, .8], [.7 - .02*n, .1, .20, .8]
        for box, color in [(red, (0, 0, 255)), (blue, (255, 0, 0))]:
            x, y, r, b = motion.rect(box, image.shape)
            image[y:b, x:r] = color
        boxes = [blue] if abs(n - 15) <= 2 else sorted([red, blue])
        monkeypatch.setattr(vision, "people", lambda _: boxes)
        anchors = [] if n else [dict(role="you", box=red, time=0), dict(role="opponent", box=blue, time=0)]
        current = tracker.update(t, image, anchors)["tracks"]
        if current["you"]["usable"]:
            assert current["you"]["box"] == red
        if current["opponent"]["usable"]:
            assert current["opponent"]["box"] == blue
        assigned.append(current["you"]["usable"])
    assert assigned[0] and assigned[-1] and not assigned[15]


def test_mid_clip_anchor_across_blocks_lost_and_reselected(monkeypatch):
    box = [.2, .25, .3, .70]
    first = np.random.default_rng(3).integers(0, 100, (100, 160, 3), dtype=np.uint8)
    after = np.clip(first.astype(int) + 150, 0, 255).astype(np.uint8)

    def samples(path, start, end, *_):
        for i in range(125):
            if start <= i / 25 <= end:
                yield i / 25, first if i < 90 else after

    monkeypatch.setattr(media, "frames", samples)
    monkeypatch.setattr(vision, "people", lambda _: [box])
    monkeypatch.setattr(vision, "pose", _pose)
    cfg = dict(start=0, end=5, anchors=[dict(role="you", box=box, time=t) for t in (3.05, 4)])
    progress = []
    results = list(vision.track(None, cfg, progress.append, lambda: False))
    assert [f["time"] for f in results] == [i / 25 for i in range(125)]
    assert progress == sorted(progress)
    assert "cut" in results[90]["flags"]
    assert all(f["tracks"]["you"]["usable"] for f in results[:90])
    assert not any(f["tracks"]["you"]["usable"] for f in results[90:100])
    assert all(f["tracks"]["you"]["usable"] for f in results[100:])
    assert results[0]["tracks"]["you"]["trackId"] != results[-1]["tracks"]["you"]["trackId"]
    # A preview can also lie wholly before an explicit anchor.
    partial = list(vision.track(None, dict(cfg, start=1, end=1.5), lambda _: None, lambda: False))
    assert partial and all(1 <= f["time"] <= 1.5 and f["tracks"]["you"]["usable"] for f in partial)
