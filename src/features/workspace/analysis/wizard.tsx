"use client";

import { ArrowLeft, ArrowRight, LockKeyhole } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { formatDate, formatTime, localTime } from "../dates";
import { validateDetails } from "../directory/operations";
import { folderPath } from "../model";
import { useWorkspace } from "../provider";
import { discard, prepare, preview, submit } from "./api";
import type { Config, Frame, Mode } from "./contract";
import { clock, modeNames, profileStance, roleNames, roles, selectionProblem } from "./selection";
import { AnchorEditor } from "./selection-editor";
import { Highlight, SelectionPlayer, usePlayback, type Draft } from "./selection-player";
import "./wizard.css";

export { AnchorEditor };

const descriptions = {
  shadowboxing: "Analyze my movement without a target.",
  bagwork: "Analyze my movement and contact with a bag.",
  padwork: "Analyze my movement and contact with a partner's pads.",
  sparring: "Analyze exchanges between me and an opponent.",
};

function Modes({ mode, choose }: { mode?: Mode; choose: (mode: Mode) => void }) {
  return (
    <fieldset className="aw-modes" aria-labelledby="aw-title">
      {(Object.keys(modeNames) as Mode[]).map((value) => (
        <label key={value}>
          <input type="radio" name="mode" value={value} checked={mode === value} required
            onChange={() => choose(value)} aria-describedby={"aw-" + value} aria-label={modeNames[value]} />
          <span><strong>{modeNames[value]}</strong>
            <span className="ws-muted" id={"aw-" + value}>{descriptions[value]}</span>
          </span>
        </label>
      ))}
    </fieldset>
  );
}

type Details = { name: string; trainingDate: string; trainingTime: string };
type Recording = Draft & { config: Config; details: Details; initialTime?: number };

function DetailsForm({ recording, replace, done }: {
  recording: Recording;
  replace: () => void;
  done: (recording: Recording) => void;
}) {
  const { today, data: { profile } } = useWorkspace();
  const { id, media, config, details } = recording;
  const playback = usePlayback(0, media.duration, config.start);
  const [start, setStart] = useState(String(config.start));
  const [end, setEnd] = useState(String(config.end));
  const [error, setError] = useState("");
  const included = config.anchors.filter((a) => a.time >= Number(start) && a.time <= Number(end));

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (Number(end) - Number(start) < .499 || Number(end) > media.duration) {
      return setError("Choose at least half a second within this video.");
    }
    const data = new FormData(event.currentTarget);
    const field = (key: string) => String(data.get(key)).trim();
    const discipline = field("discipline") || "Unknown";
    try {
      const { name, trainingDate, trainingTime } = validateDetails({
        name: field("name"), trainingDate: field("trainingDate"), trainingTime: field("trainingTime"),
        martialArt: discipline, trainingType: modeNames[config.mode], tags: [], notes: "",
      }, today);
      const initialTime = included.at(-1)?.time ?? (playback.time < Number(end) ? playback.time : Number(start));
      done({ id, media, initialTime, details: { name, trainingDate, trainingTime },
        config: { ...config, start: Number(start), end: Number(end), discipline, anchors: included,
          stance: profileStance(field("stance")) } });
    } catch (cause) {
      setError((cause as Error).message);
    }
  }

  return (
    <div className="aw-layout">
      <div>
        <SelectionPlayer id={id} media={media} playback={playback} />
        <div className="aw-records">
          <p className="ws-muted">{media.width} × {media.height} · {Number(media.fps.toFixed(2))} fps
            {media.orientation !== 0 && " · Rotated " + media.orientation + "°"}</p>
          <button className="ws-btn" type="button" onClick={replace}>Change video</button>
        </div>
      </div>
      <form id="aw-details" onSubmit={save} autoComplete="off" className="aw-panel">
        <label>Video name<input className="ws-field" name="name" defaultValue={details.name}
          maxLength={100} required /></label>
        <div className="aw-fields">
          <label>Training date<input className="ws-field" type="date" name="trainingDate"
            defaultValue={details.trainingDate} min="1900-01-01" max={today} required /></label>
          <label>Training time<input className="ws-field" type="time" name="trainingTime"
            defaultValue={details.trainingTime} required /></label>
          <label>Discipline (optional)<input className="ws-field" name="discipline" placeholder="Unknown"
            defaultValue={config.discipline} maxLength={80} list="aw-disciplines" /></label>
          <datalist id="aw-disciplines">
            {[profile.martialArt, ...profile.additionalArts].filter(Boolean).map((art) =>
              <option value={art} key={art} />)}
          </datalist>
          <label>Stance (optional)<select className="ws-field" name="stance" defaultValue={config.stance}>
            <option value="unknown">Unknown</option><option value="orthodox">Orthodox</option>
            <option value="southpaw">Southpaw</option><option value="switch">Switch</option>
          </select></label>
        </div>
        <fieldset className="aw-range">
          <legend className="font-semibold">Analysis range</legend>
          <p className="ws-muted aw-hint">The full recording is saved. Only this range is analyzed.</p>
          <div className="aw-fields">
            <label>Start (s)<input className="ws-field" type="number" step="any" min="0"
              max={media.duration} required value={start} onChange={(e) => setStart(e.currentTarget.value)} /></label>
            <label>End (s)<input className="ws-field" type="number" step="any" min="0"
              max={media.duration} required value={end} onChange={(e) => setEnd(e.currentTarget.value)} /></label>
            <button type="button" className="ws-btn" disabled={!playback.ready}
              onClick={() => setStart(String(playback.time))}>Start here</button>
            <button type="button" className="ws-btn" disabled={!playback.ready}
              onClick={() => setEnd(String(playback.time))}>End here</button>
          </div>
          {included.length !== config.anchors.length &&
            <p role="alert">Continuing removes selections outside this range.</p>}
        </fieldset>
        {error && <p role="alert">{error}</p>}
      </form>
    </div>
  );
}

function Review({ recording, frames, confirm }: {
  recording: Recording;
  frames: Frame[];
  confirm: (folderId: string | null) => void;
}) {
  const { data: { folders, preferences } } = useWorkspace();
  const { id, media, config, details } = recording;
  const first = frames[0].time;
  const last = frames.at(-1)!.time;
  const playback = usePlayback(first, last);
  const [accepted, setAccepted] = useState(false);
  const nearest = frames.reduce((best, f) =>
    Math.abs(f.time - playback.time) < Math.abs(best.time - playback.time) ? f : best);
  const marked = roles(config.mode).filter((role) => config.anchors.some((a) => a.role === role));
  const paths = folders.map((folder) => ({ id: folder.id, path: folderPath(folders, folder.id) }))
    .sort((a, b) => a.path.localeCompare(b.path));
  const uncertain = marked.filter((role) => frames.some((f) => !f.tracks[role]?.usable));

  return (
    <form id="aw-review" className="aw-layout" onSubmit={(event) => {
      event.preventDefault();
      if (accepted) confirm(String(new FormData(event.currentTarget).get("folder")) || null);
    }}>
      <div>
        <SelectionPlayer id={id} media={media} playback={playback}>
          {playback.ready && marked.map((role) => {
            const track = nearest.tracks[role];
            return track?.usable && <Highlight key={role} role={role} box={track.box} label={roleNames[role]} />;
          })}
        </SelectionPlayer>
        <p>Play or scrub the preview to check that the boxes follow the right subjects.</p>
        {uncertain.length > 0 && <p className="aw-hint" role="status">
          Tracking gaps for {uncertain.map((role) => roleNames[role]).join(", ")}. Go back to mark a clearer frame
          or continue with unresolved intervals.</p>}
      </div>
      <div className="aw-panel">
        <div>
          <h2 className="ws-heading">{details.name}</h2>
          <p className="ws-muted">{formatDate(details.trainingDate, preferences)} · {formatTime(details.trainingTime, preferences)}</p>
        </div>
        <dl>
          <div><dt>Analyze</dt><dd>{clock(config.start)} – {clock(config.end)}</dd></div>
          <div><dt>Track</dt><dd>{marked.map((role) => roleNames[role]).join(", ")}</dd></div>
        </dl>
        <label>Destination folder<select name="folder" className="ws-field">
          <option value="">Directory /</option>
          {paths.map(({ id, path }) => <option key={id} value={id}>{path}</option>)}
        </select></label>
        <p className="ws-muted">
          The original, playback copy and analysis stay on this PC until you delete the session.
          Your private Supabase library receives the full silent playback copy and training details.
          OpenAI is off unless you opt in later.
        </p>
        <label className="aw-consent">
          <input type="checkbox" name="confirm" required checked={accepted}
            onChange={(e) => setAccepted(e.currentTarget.checked)} />
          I’ve checked the selections and agree to save and analyze this footage.
        </label>
        <button type="submit" className="ws-btn ws-primary" disabled={!accepted || !playback.ready}>Start analysis</button>
      </div>
    </form>
  );
}

const headings = {
  mode: "What type of work is this?",
  video: "Choose a video",
  details: "Video details",
  select: "Select yourself",
  review: "Check tracking",
};

type Step = keyof typeof headings;
const previous = { video: "mode", details: "mode", select: "details", review: "select" } as const;
const progress = {
  preparing: "Checking the video and preparing playback…",
  tracking: "Tracking the marked subjects around your last selection…",
  removing: "Removing draft…",
  submitting: "Saving private video and starting analysis…",
};

export function Wizard() {
  const { today, data: { profile, preferences } } = useWorkspace();
  const router = useRouter();
  const title = useRef<HTMLHeadingElement>(null);
  const request = useRef<AbortController | null>(null);
  const [step, setStep] = useState<Step>("mode");
  const [mode, setMode] = useState<Mode>();
  const [recording, setRecording] = useState<Recording>();
  const [frames, setFrames] = useState<Frame[]>([]);
  const [busy, setBusy] = useState<keyof typeof progress>();
  const [error, setError] = useState("");

  useEffect(() => () => request.current?.abort(), []);

  function go(next: Step) {
    setError("");
    setStep(next);
    requestAnimationFrame(() => {
      title.current?.focus({ preventScroll: true });
      title.current?.scrollIntoView({ block: "start" });
    });
  }

  async function run(stage: keyof typeof progress, action: (signal: AbortSignal) => Promise<void>) {
    if (request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setBusy(stage);
    setError("");
    try {
      await action(controller.signal);
      // Keep submission locked while the browser navigates to the saved report.
      if (stage === "submitting") return;
    } catch (cause) {
      if (!controller.signal.aborted) setError((cause as Error).message || "Check the local service and try again.");
    }
    if (request.current === controller) {
      request.current = null;
      setBusy(undefined);
    }
  }

  function reset(leave: boolean) {
    request.current?.abort();
    request.current = null;
    void run("removing", async () => {
      if (recording) await discard(recording.id);
      setRecording(undefined);
      setFrames([]);
      if (leave) router.push("/app");
      else go("video");
    });
  }

  function load(file: File) {
    if (!mode) return;
    if (!file.size || file.size > 1024 ** 3 || !/\.(mp4|mov|webm)$/i.test(file.name)) {
      return setError("Choose a non-empty MP4, MOV or WebM file up to 1 GiB.");
    }
    void run("preparing", async (signal) => {
      const draft = await prepare(file, mode, signal);
      if (signal.aborted) return;
      setRecording({ ...draft, details: {
        name: file.name.replace(/\.[^.]+$/, "").replace(/[\\/:*?"<>|]/g, " ").slice(0, 100),
        trainingDate: today, trainingTime: localTime(new Date().toISOString(), preferences.timezone),
      }, config: {
        mode, start: 0, end: draft.media.duration, anchors: [],
        stance: profileStance(profile.stance), discipline: preferences.martialArt || profile.martialArt,
      } });
      go("details");
    });
  }

  function track() {
    if (!recording || selectionProblem(recording.config)) return;
    void run("tracking", async (signal) => {
      const sample = await preview(recording.id, recording.config);
      if (signal.aborted) return;
      if (sample.length < 2) throw new Error("Too few frames to preview. Choose a longer range or another frame.");
      setFrames(sample);
      go("review");
    });
  }

  const narrow = step === "mode" || step === "video";
  return (
    <div className={narrow ? "aw-wizard aw-narrow" : "aw-wizard"}>
      <div className="aw-title">
        <h1 className="ws-title" id="aw-title" ref={title} tabIndex={-1}>{headings[step]}</h1>
        {step !== "mode" && mode && <span>{modeNames[mode]}</span>}
      </div>
      <fieldset disabled={!!busy} aria-busy={!!busy} className="min-w-0">
        {step === "mode" && <Modes mode={mode} choose={setMode} />}
        {step === "video" && <div className="aw-panel">
          <label>Local video
            <input type="file" name="file" className="ws-field file:mr-3 file:font-semibold"
              aria-describedby="aw-limits aw-privacy" accept=".mp4,.mov,.webm,video/mp4,video/quicktime,video/webm"
              onChange={(event) => {
                const file = event.currentTarget.files?.[0];
                event.currentTarget.value = "";
                if (file) load(file);
              }} />
          </label>
          <p className="ws-muted" id="aw-limits">
            MP4, MOV or WebM · Up to 1 GiB · 0.5 seconds to 10 minutes · 1–120 fps · Up to 4096 × 2160 in either orientation.
            Use a single video track with square pixels and a standard rotation.
          </p>
          <div id="aw-privacy" className="aw-private">
            <LockKeyhole size={18} />
            <p>Choosing a file prepares it on this PC. When you start analysis, a silent copy and training
              details will be saved in your private library. Only choose footage you have permission to use.</p>
          </div>
        </div>}
        {busy !== "removing" && recording && step === "details" && <DetailsForm recording={recording} replace={() => reset(false)}
          done={(next) => { setRecording(next); go("select"); }} />}
        {busy !== "removing" && recording && step === "select" && <AnchorEditor {...recording}
          onChange={(config) => {
            setError("");
            setRecording({ ...recording, initialTime: config.anchors.at(-1)?.time, config });
          }} />}
        {busy !== "removing" && recording && step === "review" && <Review recording={recording} frames={frames} confirm={(folderId) => {
          void run("submitting", () => submit(recording.id, recording.config, { ...recording.details, folderId }));
        }} />}
      </fieldset>
      {busy && <p className="aw-progress" role="status">{progress[busy]}</p>}
      {error && <p role="alert">{error}</p>}
      <div className="aw-actions">
        {step !== "mode" && <button type="button" className="ws-btn" disabled={!!busy}
          onClick={() => go(previous[step])}>
          <ArrowLeft size={16} />Back
        </button>}
        <button type="button" className="ws-btn" disabled={busy === "submitting" || busy === "removing"}
          onClick={() => reset(true)}>Cancel</button>
        {step === "mode" && <button type="button" className="ws-btn ws-primary" disabled={!mode || !!busy}
          onClick={() => {
            if (recording && mode !== recording.config.mode) reset(false);
            else go(recording ? "details" : "video");
          }}>Continue<ArrowRight size={16} /></button>}
        {step === "details" && <button type="submit" form="aw-details" disabled={!!busy} className="ws-btn ws-primary">
          Continue<ArrowRight size={16} />
        </button>}
        {step === "select" && recording && <button type="button" className="ws-btn ws-primary"
          disabled={!!busy || !!selectionProblem(recording.config)} onClick={track}>Preview tracking<ArrowRight size={16} /></button>}
      </div>
    </div>
  );
}
