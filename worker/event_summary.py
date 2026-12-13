"""Replay a complete correction log and derive traceable statistics afresh."""

from collections import defaultdict
from copy import deepcopy
from statistics import median, pstdev

from trajectories import metric


def _match(events, edit):
    """A retry can shift a peak. Reattach only to one nearby matching limb."""
    if edit["id"] in events:
        return edit["id"] if events[edit["id"]]["actor"] == edit["actor"] else None
    prefix = edit["id"].rsplit("-", 1)[0]
    found = [e["id"] for e in events.values() if e["actor"] == edit["actor"]
             and abs(e["peak"] - edit["peak"]) <= .12
             and e["id"].rsplit("-", 1)[0] == prefix]
    return found[0] if len(found) == 1 else None


def _manual(edit, config):
    actor, time = edit["actor"], edit["peak"]
    return dict(id=edit["id"], actor=actor, recipient=None, start=time, peak=time, end=time,
                family="unknown", subtype="unknown", side="unknown",
                stance=config.get("stance", "unknown") if actor == "you" else "unknown",
                contact="unknown", region="unclear", defenses=["unknown"], effect="unknown",
                evidence=["Added during video review."], strength="limited", metrics={},
                review="corrected", reasons=["No automatic measurements for this annotation."],
                visibility=0, provenance="review")


def _normalize(event, mode):
    if event["family"] == "defense" or mode == "shadowboxing":
        event.update(contact="not_applicable", region="not_applicable", recipient=None,
                     defenses=["not_applicable"], effect="not_applicable")
        return
    if event["contact"] == "not_applicable":
        event["contact"] = "unknown"
    if event["region"] == "not_applicable" or event["contact"] != "likely_contact":
        event["region"] = "unclear"
    if mode == "sparring":
        event["recipient"] = "opponent" if event["actor"] == "you" else "you"
        choices = list(dict.fromkeys(d for d in event["defenses"]
                                    if d not in ("unknown", "none_observed", "not_applicable")))
        event["defenses"] = choices or [
            "none_observed" if "none_observed" in event["defenses"] else "unknown"]
        if event["contact"] == "likely_contact" and event["region"] == "guard":
            event["effect"] = "guard_contact"
        elif event["contact"] == "likely_contact" and choices:
            event["effect"] = "contact_observed"
        elif event["contact"] == "likely_miss" and choices:
            event["effect"] = "visible_separation"
        else:
            event["effect"] = "unknown"
    else:
        if mode == "bagwork":
            event["recipient"] = "bag"
            if event["contact"] == "likely_contact":
                event["region"] = "bag"
        elif event["recipient"] not in ("pad1", "pad2", "holder"):
            event["recipient"] = None
        event.update(defenses=["not_applicable"], effect="not_applicable")


def _apply(original, edits, config):
    events = {e["id"]: deepcopy(e) for e in original["events"]}
    for edit in edits:
        if not config["start"] <= edit["peak"] <= config["end"]:
            continue
        if config["mode"] != "sparring" and edit["actor"] != "you":
            continue
        op, changes = edit["op"], edit["changes"]
        key = _match(events, edit)
        if op == "remove":
            events.pop(key, None)
            continue
        if op == "confirm":
            if key is not None:
                events[key]["review"] = "confirmed"
            continue
        if op == "add" and key is None:
            # A retry can recover a previously missed attempt. Avoid counting
            # both the manual annotation and the new matching detection.
            nearby = [e["id"] for e in events.values() if e["actor"] == edit["actor"]
                      and abs(e["peak"] - edit["peak"]) <= .08
                      and e["family"] == changes.get("family")
                      and e["side"] == changes.get("side")
                      and e["review"] == "pending"]
            if len(nearby) == 1:
                key = nearby[0]
        if key is None and op != "add":
            continue  # keep the edit in history, never transfer to an unrelated actor
        event = events.pop(key) if key else _manual(edit, config)
        if op == "add":
            event["id"] = edit["id"]
        if event["metrics"] and (changes.get("family", event["family"]) != event["family"]
                                 or changes.get("side", event["side"]) != event["side"]):
            event["metrics"] = {}
            event["reasons"] = ["Original limb measurements were omitted after relabelling."]
        if event["provenance"] != "review":
            event["provenance"] = "projected-motion-v1 + review"
            event["evidence"] = ["Label or outcome corrected during video review."]
            event["reasons"] = [s for s in event["reasons"] if "measurements" in s or "posture" in s]
        event.update(changes)
        event["review"] = "corrected"
        _normalize(event, config["mode"])
        events[event["id"]] = event
    return sorted(events.values(), key=lambda e: e["peak"])


def _summarize(events, actor, mode, gaps):
    rows = []

    def row(key, label, formula, selected, population, value, unit="events", limits=()):
        rows.append(dict(id=f"{actor}-{key}", actor=actor, label=label, formula=formula,
                         eligible=len(selected), excluded=len(population) - len(selected),
                         eventIds=[e["id"] for e in selected],
                         value=value, unit=unit, limitations=list(limits)))

    def count(key, label, population, selected):
        row(key, label, f"Count of {label.lower()} for this actor", selected, population, len(selected))

    def continuous(a, b):
        return not any(g["role"] == actor and g["start"] < b["peak"] and g["end"] > a["peak"]
                       for g in gaps)

    attempts = [e for e in events if e["family"] != "defense"]
    count("attempts", "Attempts", events, attempts)
    if mode != "shadowboxing":
        resolved = [e for e in attempts if e["contact"] in ("likely_contact", "likely_miss")]
        contacts = [e for e in resolved if e["contact"] == "likely_contact"]
        for outcome, label in (("likely_contact", "Likely contact"), ("likely_miss", "Likely miss"),
                               ("unknown", "Unresolved attempts")):
            count(outcome, label, attempts, [e for e in attempts if e["contact"] == outcome])
        row("contact_rate", "Contact among resolved attempts",
            f"{len(contacts)} likely contacts / {len(resolved)} resolved attempts × 100",
            resolved, attempts, round(100 * len(contacts) / len(resolved), 1) if resolved else None,
            "%", ["Unresolved attempts excluded. Protective contact is included."])
        for region in sorted({e["region"] for e in contacts}):
            count("region-" + region, "Contact · " + region, contacts,
                  [e for e in contacts if e["region"] == region])
        if mode == "padwork":
            for target in ("pad1", "pad2", "holder"):
                if any(e["recipient"] == target for e in attempts):
                    count("target-" + target, "Contact · " + target, contacts,
                          [e for e in contacts if e["recipient"] == target])
    for status in ("pending", "confirmed", "corrected"):
        count(status, status.capitalize() + " events", events, [e for e in events if e["review"] == status])
    if mode == "sparring":
        for label in sorted({d for e in attempts for d in e["defenses"]}):
            count("defense-" + label, "Recipient · " + label.replace("_", " "), attempts,
                  [e for e in attempts if label in e["defenses"]])
    elif mode == "shadowboxing":
        count("defenses", "Defensive movements", events, [e for e in events if e["family"] == "defense"])

    # Consecutive attempts of one actor are grouped only within observed spans.
    combos, current = [], []
    for event in attempts:
        if current and (event["peak"] - current[-1]["peak"] > .65 or not continuous(current[-1], event)):
            if len(current) >= 2:
                combos.append(current)
            current = []
        current.append(event)
    if len(current) >= 2:
        combos.append(current)
    for n, group in enumerate(combos, 1):
        for event in group:
            event["metrics"]["combination"] = metric(n, "group")
    row("combinations", "Combinations", "Groups of 2+ attempts with consecutive peaks ≤ 0.65 s apart",
        [e for group in combos for e in group], attempts, len(combos), "groups")

    groups = defaultdict(list)
    for e in attempts:
        view = e["metrics"].get("shoulder_span")
        if not view or e["side"] == "unknown" or e["subtype"] == "unknown":
            continue
        bin_id = int(view["value"] / .25)
        groups[e["family"], e["side"], e["subtype"], e["stance"], bin_id].append(e)
    for (family, side, label, stance, view), group in groups.items():
        title = f"{side.title()} {label.replace('_', ' ')}"
        prefix = f"{family}-{side}-{label}-{stance}-{view}"
        note = [f"Same side and stance, projected shoulder span {view*.25:.2f} to <{(view+1)*.25:.2f} torso lengths."]
        row(prefix, title + " repetitions", "Count in this view group", group, attempts, len(group), limits=note)
        if len(group) < 3:
            continue
        if all(continuous(a, b) for a, b in zip(group, group[1:])):
            intervals = [b["peak"] - a["peak"] for a, b in zip(group, group[1:])]
            row(prefix + "-interval", title + " interval", "Median time between successive peaks",
                group, attempts, round(median(intervals), 3), "s", note)
        for key, name, unit in (("return_time", "return", "s"), ("extension_time", "extension", "s"),
                                ("relative_displacement", "displacement", "torso lengths")):
            selected = [e for e in group if key in e["metrics"]]
            if len(selected) < 3:
                continue
            values = [e["metrics"][key]["value"] for e in selected]
            typical = median(values)
            row(prefix + "-" + key, title + " " + name, "Median " + name,
                selected, attempts, round(typical, 3), unit, note)
            if key != "relative_displacement":
                continue
            row(prefix + "-variation", title + " variability", "Population standard deviation of displacement",
                selected, attempts, round(pstdev(values), 3), unit, note)
            mad = median(abs(x - typical) for x in values)
            for e, value in zip(selected, values):
                if abs(value - typical) > max(3 * mad, .2):
                    e["reasons"].append(f"Replay this displacement against the median of {len(values)}"
                                        f" comparable repetitions ({typical:g} torso lengths).")
            if len(values) >= 6:
                half = len(values) // 2
                change = median(values[-half:]) - median(values[:half])
                row(prefix + "-change", title + " change",
                    f"Median displacement of last {half} minus first {half} repetitions",
                    selected[:half] + selected[-half:], attempts, round(change, 3), unit, note)
    return rows


def revise(original, edits, config):
    events = _apply(original, edits, config)
    actors = ["you", "opponent"] if config["mode"] == "sparring" else ["you"]
    aggregates = []
    for actor in actors:
        own = [e for e in events if e["actor"] == actor]
        aggregates.extend(_summarize(own, actor, config["mode"], original["gaps"]))
    return {**original, "events": events, "aggregates": aggregates}
