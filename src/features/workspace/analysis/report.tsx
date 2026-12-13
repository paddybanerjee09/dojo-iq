"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, RefreshCw } from "lucide-react";
import { useWorkspace } from "../provider";
import { cancel, correct, interpret, retry, status } from "./api";
import type { Edit, Job, Observation, Report } from "./contract";
import { Replay } from "./replay";
import { Editor, Evidence, label, title } from "./review";
import { clock, modeNames, roleNames, selectionProblem } from "./selection";
import { AnchorEditor } from "./wizard";
import "./report.css";

const running = ["queued", "decoding", "tracking", "measuring", "classifying", "interpreting"];
type Choose = (event: Observation) => void;

export function AnalysisReport({ id }: { id: string }) {
  const { data } = useWorkspace();
  const video = data.videos.find((v) => v.id === id);
  const [job, setJob] = useState<Job>();
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [refresh, setRefresh] = useState(0);
  useEffect(() => {
    let closed = false;
    let task: ReturnType<typeof setTimeout>;
    async function poll() {
      try {
        const state = await status(id);
        if (closed) return;
        setJob(state);
        setError("");
        if (running.includes(state.stage)) task = setTimeout(poll, 1500);
      } catch (cause) {
        if (!closed) setError((cause as Error).message);
      }
    }
    void poll();
    return () => { closed = true; clearTimeout(task); };
  }, [id, refresh]);

  async function action(work: Promise<unknown>) {
    setPending(true);
    setError("");
    try {
      await work;
      setRefresh((n) => n+1);
      return true;
    } catch (cause) {
      setError((cause as Error).message);
      return false;
    } finally { setPending(false); }
  }

  const busy = job && running.includes(job.stage);
  return <div className="ar-report">
    <Link className="ar-back ws-muted" href={"/app/directory?video=" + id}><ArrowLeft size={16}/>Directory</Link>
    <header>
      <h1 className="ws-title">{video?.name || "Video analysis"}</h1>
      {job && <p className="ws-muted">{modeNames[job.mode]} · {job.report ?
        "Revision " + job.report.revision + " · " + job.report.corrections.length + " edits" : "Local analysis"}</p>}
    </header>
    {error && <div className="ar-notice" role="alert">{error}
      <button className="ws-btn" onClick={() => setRefresh((n) => n+1)}>Reload</button></div>}
    {!job && !error && <p role="status">Opening analysis…</p>}
    {job && busy && <div className="ar-notice" role="status">
      <span>{label(job.stage)}{job.stage === "tracking" && " · " + clock(job.processed) + " of " + clock(job.total)}</span>
      <button className="ws-btn" disabled={pending} onClick={() => action(cancel(id))}>Cancel processing</button>
    </div>}
    {job && ["failed", "cancelled", "draft"].includes(job.stage) && <div className="ar-notice" role="status">
      {job.message || "Recording saved. Resume processing on this computer."}
      <button className="ws-btn" disabled={pending} onClick={() => action(retry(id))}><RefreshCw size={16}/>Retry</button>
    </div>}
    {job?.report && <Results key={id} job={job} report={job.report} action={action}
      disabled={!!busy || pending}/>}
  </div>;
}

function Results({ job, report, action, disabled }: {
  job: Job; report: Report; action: (p: Promise<unknown>) => Promise<boolean>; disabled: boolean;
}) {
  const { config, media, videoId: id, revision, events, aggregates } = report;
  const video = useRef<HTMLVideoElement>(null);
  const [time, setTime] = useState(config.start);
  const [idSelected, setSelected] = useState<string>();
  const [actor, setActor] = useState<Observation["actor"]>("you");
  const [filter, setFilter] = useState("all");
  const [editing, setEditing] = useState<"add" | "update">();
  const [anchors, setAnchors] = useState(config);
  const [fix, setFix] = useState<number>();
  const [zoom, setZoom] = useState(1);
  const [consent, setConsent] = useState(false);
  const [images, setImages] = useState(false);
  const [comparison, setComparison] = useState<string>();
  const timeline = useRef<HTMLDivElement>(null);
  const own = events.filter((e) => e.actor === actor);
  const selected = own.find((e) => e.id === idSelected);
  const stat = aggregates.find((a) => a.id === comparison && a.actor === actor);
  const actors = config.mode === "sparring" ? ["you", "opponent"] as const : ["you"] as const;
  const filtered = own.filter((e) => filter === "all" || filter === e.review || filter === e.contact ||
    filter === e.family || (filter === "stat" && stat?.eventIds.includes(e.id)));
  const location = (t: number) => (t-config.start)/(config.end-config.start);
  const show = (e: Observation) => {
    setEditing(undefined);
    setSelected(e.id);
    setActor(e.actor);
    const player = video.current!;
    player.pause();
    player.currentTime = Math.max(config.start, e.start-.35);
    const track = timeline.current!;
    track.scrollLeft = location(e.peak)*track.scrollWidth-track.clientWidth/2;
    if (player.getBoundingClientRect().top < 0) player.scrollIntoView({block:"center"});
  };

  const save = async (edit: Edit) => {
    if (await action(correct(id, revision, edit))) {
      setEditing(undefined);
      setFilter("all");
      setSelected(edit.op === "remove" ? undefined : edit.id);
    }
  };
  const startEdit = () => { video.current!.pause(); setEditing("add"); };
  const seekGap = (t: number) => {
    video.current!.pause();
    video.current!.currentTime = t;
    setAnchors(config);
    setFix(t);
  };

  return <>
    <div className="ar-grid" data-inspecting={!!selected || !!editing}>
      <div className="ar-view">
        <Replay {...{report, video, time}} onTime={setTime} current={selected}/>
        <div className="ar-caption">
          <h2 className="ws-heading">Round</h2>
          <div className="ar-controls">
            <button className="ws-icon" aria-label="Zoom out" disabled={zoom === 1} onClick={() => setZoom(zoom/2)}>−</button>
            {zoom}×
            <button className="ws-icon" aria-label="Zoom in" disabled={zoom === 32} onClick={() => setZoom(zoom*2)}>+</button>
          </div>
        </div>
        <div className="ar-track" ref={timeline}>
          <div style={{width: zoom*100 + "%", position: "relative"}}>
            {actors.map((a) => <div key={a} className="ar-lane" data-actor={a}>
              <span>{roleNames[a]}</span>
              {events.filter((e) => e.actor === a).map((e) =>
                <button key={e.id} style={{left:location(e.peak)*100+"%"}}
                  data-review={e.review} title={title(e) + " · " + clock(e.peak)}
                  aria-label={roleNames[a] + " " + title(e) + " at " + clock(e.peak)}
                  aria-pressed={e === selected} onClick={() => { setFilter("all"); show(e); }} />)}
            </div>)}
            <i style={{left:location(time)*100+"%"}}/>
          </div>
        </div>
        <p className="ws-muted">Hollow marks are estimates. Filled marks have been reviewed.</p>
      </div>

      <div className="ar-side">
        <div className="ar-controls">
          {actors.map((a) => <button className="ws-btn" key={a} aria-pressed={actor === a} onClick={() => {
            setActor(a); setFilter("all"); setSelected(undefined); setEditing(undefined);
          }}>{roleNames[a]}</button>)}
          <button className="ws-btn" disabled={disabled} onClick={startEdit}>Add event</button>
        </div>
        <fieldset disabled={disabled} className="min-w-0">
          {editing ? <Editor event={editing === "update" ? selected : undefined}
            peak={editing === "update" && selected ? selected.peak : Math.min(config.end,Math.max(time,config.start))}
            actor={actor} mode={config.mode} save={save} close={() => setEditing(undefined)}/>
            : selected && <Evidence event={selected} key={selected.id} edit={() => setEditing("update")}
              save={(op) => save({op, peak:selected.peak, actor, id:selected.id, changes:{}})}/>}
        </fieldset>
        <div className="ar-caption">
          <h2 className="ws-heading">Events · {filtered.length}</h2>
          <select className="ws-field" aria-label="Filter events" value={filter} onChange={(e) => setFilter(e.target.value)}>
            <option value="all">All events</option>
            <option value="pending">To review</option>
            {["confirmed", "corrected", "punch", "kick", ...(config.mode === "shadowboxing" ?
              ["defense"] : ["likely_contact", "likely_miss", "unknown"])].map((s) => <option value={s} key={s}>{label(s)}</option>)}
            {stat && <option value="stat">Statistic examples</option>}
          </select>
        </div>
        <div className="ar-list">
          {filtered.map((e) => <button key={e.id} onClick={() => show(e)} aria-pressed={e === selected}>
            <time>{clock(e.peak)}</time><strong>{title(e)}</strong>
            <span className="ws-muted">{e.contact === "not_applicable" ? e.review : label(e.contact)}</span>
          </button>)}
          {!filtered.length && <p className="ws-muted">{own.length ? "No matching events." :
            "No clear events detected. Review the footage and add any missed movements."}</p>}
        </div>
      </div>
    </div>
    <section className="ar-section">
      <div className="ar-caption"><h2 className="ws-heading">Coverage</h2>
        <button className="ws-btn" disabled={disabled} onClick={() => seekGap(time)}>Adjust tracking</button></div>
      <div className="ar-controls">{report.coverage.map((c) => <span key={c.role}>
        {roleNames[c.role]} · {c.usable.toFixed(2)} / {c.total.toFixed(2)} s usable</span>)}</div>
      {!!report.gaps.length && <details>
        <summary>{report.gaps.length} tracking gaps · select a clear frame to split or re-anchor a track</summary>
        <div className="ar-list">{report.gaps.map((g, i) => <button key={i} disabled={disabled} onClick={() => seekGap(g.start)}>
          <time>{clock(g.start)} – {clock(g.end)}</time><strong>{roleNames[g.role]}</strong>
          <span>{g.reasons.map(label).join(", ")}</span></button>)}</div>
      </details>}
      {fix !== undefined && <fieldset className="aw-wizard ar-edit" disabled={disabled}>
        <AnchorEditor {...{id,media}} config={anchors} onChange={setAnchors} initialTime={fix}/>
        <div className="ar-controls">
          <button className="ws-btn ws-primary" disabled={!!selectionProblem(anchors) || anchors === config}
            onClick={async () => { if (await action(retry(id, anchors, revision))) setFix(undefined); }}>Reprocess tracking</button>
          <button className="ws-btn" onClick={() => setFix(undefined)}>Keep unresolved</button>
        </div>
      </fieldset>}
    </section>
    <Statistics {...{report, actor}} choose={(e, stat) => {
      setComparison(stat); setFilter("stat"); show(e);
    }}/>
    <section className="ar-section">
      <h2 className="ws-heading">Movement interpretation</h2>
      <p>Local report available · {job.ai === "off" ? "OpenAI off" : job.ai}</p>
      {job.aiMessage && <p role="status">{job.aiMessage}</p>}
      {job.interpretation?.revision === revision && <Reading data={job.interpretation} report={report}
        choose={(e) => { setFilter("all"); show(e); }}/>}
      <fieldset disabled={disabled} className="ar-opt">
        <label><input type="checkbox" checked={consent} onChange={(e) => {
          setConsent(e.target.checked); if (!e.target.checked) setImages(false);
        }}/>Send selected event measurements, summaries and visibility limits to OpenAI for this request.</label>
        <label><input type="checkbox" disabled={!consent} checked={images} onChange={(e) => setImages(e.target.checked)}/>
          Also allow up to two timestamped, blurred forearm crops when isolated.</label>
        <p className="ws-muted">No whole video, names or notes. API processing can incur charges. Storage is disabled for the response.
          OpenAI may retain abuse monitoring logs for up to 30 days. Leave unchecked to stay local.</p>
        <button className="ws-btn" disabled={!consent} onClick={() => {
          void action(interpret(id, revision, images));
          setConsent(false); setImages(false);
        }}>{job.ai === "off" ? "Request interpretation" : "Regenerate interpretation"}</button>
      </fieldset>
    </section>
  </>;
}

function Statistics({ report, actor, choose }: {
  report: Report; actor: Observation["actor"]; choose: (event: Observation, id: string) => void;
}) {
  const rows = report.aggregates.filter((a) => a.actor === actor);
  return <section className="ar-section">
    <h2 className="ws-heading">{roleNames[actor]} · Round summary</h2>
    <div className="ar-stats">{rows.map((a) => {
      const example = report.events.find((e) => a.eventIds.includes(e.id));
      return <button key={a.id} disabled={!example} onClick={() => example && choose(example, a.id)}>
        <span>{a.label}</span>
        <strong>{a.value === null ? "—" : a.value + " " + a.unit}</strong>
        <span className="ws-muted">{a.formula} · {a.eligible} included · {a.excluded} excluded</span>
        {a.limitations.map((text) => <span className="ws-muted" key={text}>{text}</span>)}
      </button>;
    })}</div>
    <details><summary>How to read the estimates</summary>
      <p>Projected 2D measurements use the median visible shoulder-to-hip distance as a torso length.
        Posture uses the median of quiet landmarks in the preceding quarter second. Missing angles or return
        times mean the view or motion was insufficient. Camera movement, occlusion and depth can hide contact.</p>
      <p>Evidence strength is qualitative. The system cannot establish force, scoring, intent or injury.
        Contact with a guard can coincide with visible defense. Unresolved attempts stay outside the rate.</p>
      <p>{report.media.width} × {report.media.height} · {report.media.fps.toFixed(2)} fps · {Object.values(report.models).join(" · ")}</p>
    </details>
  </section>;
}

function Reading({ data, report, choose }: { data: NonNullable<Job["interpretation"]>; report: Report; choose: Choose }) {
  return <div className="ar-reading">
    <strong>OpenAI interpretation</strong><p>{data.summary}</p>
    {data.findings.map((finding,i) => {
      const event = report.events.find((e) => e.id === finding.eventId && e.actor === finding.actor);
      const metric = report.aggregates.find((m) => m.id === finding.aggregateId);
      return event && <button className="ws-btn" key={i} onClick={() => choose(event)}>
        <strong>{roleNames[event.actor]} · {title(event)} · {clock(event.peak)}</strong>
        {metric && <span>{metric.label} · {metric.value} {metric.unit} · {metric.eligible} included</span>}
        <span>{finding.interpretation}</span><span>Review · {finding.review}</span>
      </button>;
    })}
    {data.limitations.map((s) => <p className="ws-muted" key={s}>{s}</p>)}
  </div>;
}
