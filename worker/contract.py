"""The worker consumes the app's versioned Zod definitions, including allowed edits."""
import json
from pathlib import Path
import subprocess

from jsonschema import Draft202012Validator, FormatChecker
from fastapi import HTTPException

SCHEMAS = json.loads(subprocess.check_output(
    ["node", "--experimental-strip-types", "--no-warnings", "scripts/analysis-schema.mjs"],
    cwd=Path(__file__).resolve().parents[1], timeout=20))
VALIDATORS = {key: Draft202012Validator(schema, format_checker=FormatChecker())
              for key, schema in SCHEMAS.items()}
REQUIRED = {"shadowboxing": {"you"}, "bagwork": {"you", "bag"},
            "padwork": {"you", "holder", "pad1"}, "sparring": {"you", "opponent"}}


def validate(key, data):
    if not VALIDATORS[key].is_valid(data):
        raise HTTPException(422, "Check the analysis fields and try again.")
    return data


def overlap(a, b):
    x, y, w, h = a
    u, v, s, t = b
    area = max(0, min(x+w, u+s)-max(x, u)) * max(0, min(y+h, v+t)-max(y, v))
    return area / (w*h+s*t-area)


def selection(config, state):
    validate("config", config)
    start, end = config["start"], config["end"]
    if (config["mode"] != state["mode"] or not state["media"] or
            end-start < .499 or end > state["media"]["duration"] + .01):
        raise HTTPException(422, "Check the mode and time range.")
    required = REQUIRED[state["mode"]]
    roles = {a["role"] for a in config["anchors"]}
    if not required <= roles <= required | ({"pad2"} if state["mode"] == "padwork" else set()):
        raise HTTPException(422, "Select all required participants and targets.")
    for i, a in enumerate(config["anchors"]):
        x, y, w, h = a["box"]
        if (min(w, h) < .002 or x+w > 1.00001 or y+h > 1.00001
                or not start <= a["time"] <= end):
            raise HTTPException(422, "Draw a visible box inside the selected interval.")
        for b in config["anchors"][:i]:
            if abs(a["time"]-b["time"]) < .015 and (
                    a["role"] == b["role"] or overlap(a["box"], b["box"]) > .78):
                raise HTTPException(422, "Each role needs a distinct selection.")
    return config
