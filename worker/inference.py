"""Immutable RTMDet and RTMPose sessions. No model or identity downloads at runtime."""

from functools import lru_cache
import os
import threading

import cv2
import numpy as np
import onnxruntime as ort

from bootstrap import CACHE, MANIFEST, verified

CONFIDENCE = 0.35
cv2.setNumThreads(2)
ort.set_default_logger_severity(3)
_lock = threading.RLock()  # DirectML disallows concurrent Run calls on one session.


def _load(path, device):
    options = ort.SessionOptions()
    options.enable_mem_pattern = False
    options.intra_op_num_threads = 4
    options.execution_mode = ort.ExecutionMode.ORT_SEQUENTIAL
    providers = ["CPUExecutionProvider"]
    if device != "cpu":
        providers.insert(0, ("DmlExecutionProvider", {"device_id": str(int(device))}))
    model = ort.InferenceSession(str(path), options, providers=providers)
    model.disable_fallback()
    # Force a run so startup catches missing drivers and incompatible operators.
    model.run(None, {"input": np.zeros(model.get_inputs()[0].shape, np.float32)})
    return model


@lru_cache(maxsize=1)
def _models(device):
    paths = []
    for key in ("detector", "pose"):
        entry = MANIFEST[key]
        path = CACHE / entry["filename"]
        if not verified(path, entry):
            raise RuntimeError("Missing or invalid model. Run worker/setup.ps1.")
        paths.append(path)
    try:
        return tuple(_load(path, device) for path in paths)
    except Exception:
        if device == "cpu":
            raise
        return tuple(_load(path, "cpu") for path in paths)


def _device():
    # DXGI 1 is the discrete GPU on the target hybrid laptop.
    return os.environ.get("DOJO_VISION_DEVICE", "1")


def health():
    models = {key: MANIFEST[key]["filename"].removesuffix(".onnx") + "@" + MANIFEST[key]["revision"][:10]
              for key in ("detector", "pose")}
    models.update(backend="unavailable", runtime=f"onnxruntime {ort.__version__}")
    try:
        with _lock:
            detector, pose = _models(_device())
        providers = [m.get_providers()[0] for m in (detector, pose)]
        models["backend"] = ", ".join(dict.fromkeys(
            f"DirectML {_device()}" if provider == "DmlExecutionProvider" else "CPU" for provider in providers))
        return dict(ready=True, models=models)
    except Exception:
        return dict(ready=False, models=models)


_MEAN = np.array([123.675, 116.28, 103.53], np.float32)
_STD = np.array([58.395, 57.12, 57.375], np.float32)


def _run(index, image):
    # RTMDet expects BGR, RTMPose expects RGB. The input image is always BGR.
    rgb = image[:, :, ::-1]
    data = (rgb - _MEAN) / _STD
    if index == 0:
        data = data[:, :, ::-1]
    tensor = np.ascontiguousarray(data.transpose(2, 0, 1)[None])
    with _lock:
        return _models(_device())[index].run(None, {"input": tensor})


def people(image):
    h, w = image.shape[:2]
    scale = 320 / max(w, h)
    patch = np.full((320, 320, 3), 114, np.uint8)
    pw, ph = round(w * scale), round(h * scale)
    patch[:ph, :pw] = cv2.resize(image, (pw, ph))
    dets, labels = _run(0, patch)
    boxes = []
    for (x1, y1, x2, y2, score), label in zip(dets[0], labels[0]):
        if label == 0 and score >= 0.35:
            x, y, right, bottom = np.clip([x1 / pw, y1 / ph, x2 / pw, y2 / ph], 0, 1).astype(float).tolist()
            if right - x > 0.02 and bottom - y > 0.06:
                boxes.append([x, y, right - x, bottom - y])
    return boxes[:24]


def pose(image, box):
    """COCO-WholeBody 0..22, normalized to upright source. SimCC scores are not probabilities."""
    h, w = image.shape[:2]
    x, y, width, height = np.array(box) * [w, h, w, h]
    scale = 1.25 * max(width / 192, height / 256)
    x0, y0 = x + width / 2 - 96 * scale, y + height / 2 - 128 * scale
    matrix = np.array([[scale, 0, x0], [0, scale, y0]])
    patch = cv2.warpAffine(image, matrix, (192, 256), flags=cv2.WARP_INVERSE_MAP | cv2.INTER_LINEAR)
    sx, sy = (a[0, :23] for a in _run(1, patch))
    px = (sx.argmax(1) * scale / 2 + x0) / w
    py = (sy.argmax(1) * scale / 2 + y0) / h
    scores = np.minimum(sx.max(1), sy.max(1))
    scores[(px < 0) | (px > 1) | (py < 0) | (py > 1)] = 0
    return np.clip(np.column_stack((px, py, scores)), 0, 1).round(6)
