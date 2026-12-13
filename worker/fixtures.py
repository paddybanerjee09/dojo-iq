"""Recreate local-only research excerpts. No private files or automatic app downloads."""
import hashlib
from pathlib import Path
import subprocess
import sys
from urllib.parse import quote
from urllib.request import Request, urlopen

import imageio_ffmpeg

# Attribution and links to licenses are also in dojo-vault/research/analysis-baseline.md.
SOURCES = {
    "Boxing_training": ("Boxing_training.webm", "Evworo, CC BY-SA 3.0",
        "2dd4c6269c120978630b1a1e1fd3819b53d75b02dd1b9a6e34a5e9e9de966430"),
    "Boxing_Heavy_Bag_Analysis": ("Boxing_Heavy_Bag_Analysis.webm", "UncleSamPatriot, CC BY 4.0",
        "8ed82b9a6cc34468268b35d9447621a59ae4ce969ab20ce55184195d4ae6f7e9"),
    "Thi2": ("Thierry_Gilletto_et_Axelle_Clerc_Berthilier_à_l'entraînement_-_2.webm", "Benoît Prieur, CC0",
        "ca60f778b9e0bf3dc9cfd7dae85772ced20952ed63e928692b1ae670598a1bd4"),
    "Muai": ("Muay_Thai_in_Lamai.webm", "Christophe95, CC BY-SA 4.0",
        "e46cea44210ca615d1d715bddad80d9cc8a3fe66fe8f8723e7293ceda524705d"),
}


def fetch(root):
    root.mkdir(parents=True, exist_ok=True)
    for key, (filename, credit, digest) in SOURCES.items():
        print(key, credit, "https://commons.wikimedia.org/wiki/File:"+quote(filename), flush=True)
        source = root / (key+".webm")
        if not source.exists():
            # Commons stores media under two directories derived from the file name.
            slug = hashlib.md5(filename.encode(), usedforsecurity=False).hexdigest()
            url = f"https://upload.wikimedia.org/wikipedia/commons/{slug[0]}/{slug[:2]}/{quote(filename)}"
            with urlopen(Request(url, headers={"User-Agent": "DojoIQ/1.0 (local tracking test)"}), timeout=120) as r:
                data = r.read(140_000_000)
            if hashlib.sha256(data).hexdigest() != digest:
                raise RuntimeError("Fixture download failed checksum validation.")
            with source.open("xb") as output:
                output.write(data)
        with source.open("rb") as f:
            if hashlib.file_digest(f, "sha256").hexdigest() != digest:
                raise RuntimeError("Unexpected local file. Use an empty fixture directory.")
        dest = root / (source.name+".mp4")
        if not dest.exists():
            subprocess.run([imageio_ffmpeg.get_ffmpeg_exe(), "-nostdin", "-v", "error", "-n", "-i", str(source),
                            "-t", "12", "-vf", "scale=960:540", "-an", "-c:v", "libx264", "-preset", "veryfast",
                            "-threads", "4", "-pix_fmt", "yuv420p", str(dest)], check=True, timeout=180)


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit("Specify an external directory for the licensed test clips.")
    target = Path(sys.argv[1]).resolve()
    if target.is_relative_to(Path(__file__).resolve().parents[1]):
        sys.exit("Keep downloaded video outside the repository.")
    fetch(target)
