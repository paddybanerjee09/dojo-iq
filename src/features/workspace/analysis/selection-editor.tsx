import { Check, Undo2, X } from "lucide-react";
import { useEffect, useState, type PointerEvent } from "react";
import { detect } from "./api";
import type { Anchor, Box, Config, Role } from "./contract";
import { anchorProblem, atTime, clock, missingRole, overlap, rectangle, relativePoint,
  roleNames, roles, setAnchor, type Point } from "./selection";
import { Highlight, SelectionPlayer, usePlayback, type Draft } from "./selection-player";

function position(event: PointerEvent<HTMLButtonElement>) {
  return relativePoint(event.currentTarget.getBoundingClientRect(), event.clientX, event.clientY);
}

function Draw({ candidates, role, choose, warn }: {
  candidates: Box[];
  role: Role;
  choose: (box: Box) => void;
  warn: (message: string) => void;
}) {
  const [corner, setCorner] = useState<Point>();
  const [cursor, setCursor] = useState<Point>();
  const [pressed, setPressed] = useState<{ id: number; start: Point }>();
  const [x, y] = cursor ?? [.5, .5];

  function reset() {
    setPressed(undefined);
    setCursor(undefined);
    setCorner(undefined);
  }

  function finish(point: Point) {
    const start = corner ?? pressed?.start;
    reset();
    if (start) choose(rectangle(start, point));
  }

  function tap(point: Point) {
    const hits = candidates.filter(([u, v, w, h]) => point[0] >= u && point[0] <= u + w &&
      point[1] >= v && point[1] <= v + h);
    reset();
    if (hits.length === 1) choose(hits[0]);
    else if (hits.length > 1) warn("People overlap here. Choose a numbered person or draw a box.");
    else setCorner(point);
  }

  return (
    <button type="button" className="aw-draw" aria-label={"Mark " + roleNames[role]}
      aria-describedby="aw-help"
      onPointerDown={(event) => {
        if (!event.isPrimary || event.button !== 0) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        setPressed({ id: event.pointerId, start: position(event) });
        warn("");
      }}
      onPointerMove={(event) => {
        if (pressed?.id === event.pointerId) setCursor(position(event));
      }}
      onPointerUp={(event) => {
        const down = pressed;
        if (down?.id !== event.pointerId) return;
        const point = position(event);
        if (corner || Math.hypot(point[0] - down.start[0], point[1] - down.start[1]) > .008) finish(point);
        else tap(point);
      }}
      onPointerCancel={reset}
      onKeyDown={(event) => {
        const delta = event.shiftKey ? .05 : .01;
        const arrow: Record<string, Point> = { ArrowLeft: [-delta, 0], ArrowRight: [delta, 0],
          ArrowUp: [0, -delta], ArrowDown: [0, delta] };
        if (event.key === "Escape") reset();
        else if (event.key === "Enter" || event.key === " ") {
          if (corner) finish([x, y]);
          else { setCorner([x, y]); setCursor([x, y]); warn(""); }
        } else if (arrow[event.key]) {
          const [dx, dy] = arrow[event.key];
          setCursor([Math.max(0, Math.min(1, x + dx)), Math.max(0, Math.min(1, y + dy))]);
        } else return;
        event.preventDefault();
        event.stopPropagation();
      }}>
      {(corner || pressed) && cursor &&
        <Highlight box={rectangle(corner ?? pressed!.start, cursor)} role={role} label={roleNames[role]} />}
      {(corner || cursor) && <span className="aw-cursor"
        style={{ left: (cursor ?? corner!)[0] * 100 + "%", top: (cursor ?? corner!)[1] * 100 + "%" }} />}
      <span className="sr-only" aria-live="polite">
        {corner ? "Set the opposite corner." : "Set the first corner."}
        {cursor && " " + Math.round(x * 100) + "% across, " + Math.round(y * 100) + "% down."}
      </span>
    </button>
  );
}

type Detection = { time: number; boxes: Box[]; error?: string };

function usePeople(id: string, time: number, enabled: boolean) {
  const [result, setResult] = useState<Detection>();
  useEffect(() => {
    if (!enabled) return;
    let current = true;
    const timer = setTimeout(async () => {
      try {
        const boxes = await detect(id, time);
        if (current) setResult({ time, boxes });
      } catch {
        if (current) setResult({ time, boxes: [], error: "Detection unavailable. Draw a box or try another frame." });
      }
    }, 300);
    return () => { clearTimeout(timer); current = false; };
  }, [enabled, id, time]);
  return enabled && result?.time === time ? result : undefined;
}

export function AnchorEditor({ id, media, config, onChange, initialTime }: Draft & {
  config: Config;
  onChange: (next: Config) => void;
  initialTime?: number;
}) {
  const { anchors, mode, start, end } = config;
  const playback = usePlayback(start, end, initialTime ?? anchors.at(-1)?.time);
  const { time, ready, playing, seek } = playback;
  const [role, setRole] = useState<Role>(() => missingRole(config) ?? "you");
  const [history, setHistory] = useState<Anchor[][]>([]);
  const [warning, setWarning] = useState("");
  const [notice, setNotice] = useState("");
  const person = role === "you" || role === "opponent" || role === "holder";
  const canDraw = ready && !playing;
  const shown = canDraw ? anchors.filter((a) => atTime(a, time)) : [];
  const detection = usePeople(id, time, canDraw && person);
  const candidates = detection?.boxes ?? [];
  const assigned = candidates.map((box) => shown.find((a) => overlap(a.box, box) > .78));

  function update(next: Anchor[], message: string) {
    setWarning("");
    setNotice(message);
    setHistory([...history.slice(-31), anchors]);
    onChange({ ...config, anchors: next });
  }

  function choose(box: Box) {
    const next = setAnchor(anchors, { role, time, box });
    const changed = { ...config, anchors: next };
    const problem = anchorProblem(changed);
    if (problem) return setWarning(problem);
    update(next, roleNames[role] + " marked at " + clock(time) + ".");
    setRole(missingRole(changed) ?? role);
  }

  function selectRole(value: Role) {
    setRole(value);
    setWarning("");
    setNotice("");
    // A portrait clip and the role controls can span more than one phone screen.
    playback.video.current?.scrollIntoView({ block: "nearest" });
  }

  return (
    <div className="aw-layout">
      <SelectionPlayer id={id} media={media} playback={playback}>
        {candidates.map((box, index) => !assigned[index] &&
          <Highlight key={index} box={box} label={String(index + 1)} />)}
        {shown.map((a) => <Highlight key={a.role} box={a.box} role={a.role} label={roleNames[a.role]} />)}
        {canDraw && <Draw key={role + time + anchors.length} role={role} choose={choose}
          candidates={candidates} warn={setWarning} />}
      </SelectionPlayer>
      <div className="aw-panel">
        <fieldset>
          <legend className="font-semibold">Mark in this frame</legend>
          <div className="aw-roles">
            {roles(mode).map((value) => (
              <button key={value} type="button" className="ws-btn" data-role={value}
                aria-pressed={role === value} onClick={() => selectRole(value)}>
                {roleNames[value]}{value === "pad2" && " (optional)"}
                {anchors.some((a) => a.role === value) && <><Check size={16} /><span className="sr-only">Marked</span></>}
              </button>
            ))}
          </div>
        </fieldset>
        <div>
          <p id="aw-help">{playing ? "Pause on a clear frame." :
            (person ? "Choose a numbered person or draw a box around their whole body." :
              role === "bag" ? "Outline the bag, excluding the chain or stand." :
                "Outline just one pad. Keep the holder’s arm outside the box.")}</p>
          <p className="ws-muted aw-hint">Drag or tap opposite corners. With the video focused, use arrow keys to move,
            Enter to set each corner and Esc to reset.</p>
        </div>
        {person && canDraw && <div aria-live="polite">
          {!detection ? "Finding people…" : detection.error ?? (!candidates.length ?
            "No people found. Draw a box or choose another frame." :
            <div className="aw-people">{candidates.map((box, index) => (
              <button type="button" key={index} className="ws-btn" onClick={() => choose(box)}
                disabled={!!assigned[index]}>
                Person {index + 1}{assigned[index] && " · " + roleNames[assigned[index].role]}
              </button>
            ))}</div>)}
        </div>}
        {warning ? <p role="alert">{warning}</p> : <p role="status">{notice}</p>}
        <div className="aw-records">
          <button className="ws-btn" type="button" disabled={!history.length} onClick={() => {
            onChange({ ...config, anchors: history.at(-1)! });
            setHistory(history.slice(0, -1));
            selectRole(missingRole({ ...config, anchors: history.at(-1)! }) ?? role);
          }}><Undo2 size={16} />Undo</button>
          <span>{anchors.length} {anchors.length === 1 ? "selection" : "selections"}</span>
        </div>
        {!!anchors.length && <>
          <p className="ws-muted aw-hint">Choose a time to redraw. Mark the same role on another frame if tracking drifts.</p>
          <ul className="aw-times">
            {anchors.map((a) => (
              <li key={a.role + a.time}>
                <button type="button" data-role={a.role} onClick={() => { selectRole(a.role); seek(a.time); }}>
                  {roleNames[a.role]} <span>{clock(a.time)}</span>
                </button>
                <button className="ws-icon" type="button" aria-label={"Remove " + roleNames[a.role] + " at " + clock(a.time)}
                  onClick={() => {
                    selectRole(a.role);
                    update(anchors.filter((item) => item !== a), "Selection removed.");
                  }}><X size={16} /></button>
              </li>
            ))}
          </ul>
        </>}
      </div>
    </div>
  );
}
