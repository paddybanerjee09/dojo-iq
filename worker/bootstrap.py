"""Explicit, checksum-pinned installation. Serving requests never downloads models."""

import hashlib
import json
import os
from pathlib import Path
from tempfile import TemporaryDirectory
from urllib.request import urlopen

MANIFEST = json.loads(Path(__file__).with_name("models.json").read_text())
CACHE = Path(os.environ.get("LOCALAPPDATA", Path.home() / ".cache")) / "DojoIQ" / "models"


def verified(path, model):
    if not path.is_file() or path.stat().st_size != model["size"]:
        return False
    with path.open("rb") as source:
        return hashlib.file_digest(source, "sha256").hexdigest() == model["sha256"]


def install(model):
    path = CACHE / model["filename"]
    if not verified(path, model):
        url = f"{model['source']}/resolve/{model['revision']}/{model['filename']}"
        CACHE.mkdir(parents=True, exist_ok=True)
        with TemporaryDirectory(dir=CACHE) as folder:
            part = Path(folder) / "download"
            with part.open("wb") as temp, urlopen(url, timeout=60) as response:
                while block := response.read(1 << 20):
                    if temp.tell() + len(block) > model["size"]:
                        raise ValueError("Unexpected model size")
                    temp.write(block)
            if not verified(part, model):
                raise ValueError("Unexpected model checksum")
            os.replace(part, path)
    print("Verified", model["name"], model["sha256"])


if __name__ == "__main__":
    for key in ("detector", "pose"):
        install(MANIFEST[key])
