"use client";

import { useEffect, useImperativeHandle, useRef, useState, type RefObject } from "react";
import { Maximize, Pause, Play, StepBack, StepForward } from "lucide-react";
import { segment, streamUrl } from "./api";
import type { Frame, Observation, Report, Role } from "./contract";
import { clock, roleNames } from "./selection";

type Options = { Skeleton: boolean; Labels: boolean; Paths: boolean; Targets: boolean };
const bones = [[5,6],[5,7],[7,9],[6,8],[8,10],[5,11],[6,12],[11,12],[11,13],[12,14],[13,15],[14,16],[15,17],[16,20]];
const colors = { you: "#ff5757", opponent: "#59b6ff", holder: "#59b6ff", bag: "#ffd66a", pad1: "#ffd66a", pad2: "#ffd66a" };

function plot(canvas: HTMLCanvasElement, samples: Frame[], time: number, options: Options) {
  const dpr = devicePixelRatio || 1;
  const w = canvas.clientWidth, h = canvas.clientHeight;
  canvas.width = Math.round(w*dpr);
  canvas.height = Math.round(h*dpr);
  const c = canvas.getContext("2d");
  if (!c || !w) return;
  c.scale(dpr, dpr);
  const nearby = samples.filter((f) => f.time <= time+.01 && time-f.time <= .45);
  const frame = nearby.at(-1);
  if (!frame || time-frame.time > .12) return;
  c.lineWidth = 2;
  c.font = "bold 13px system-ui";
  for (const who of Object.keys(frame.tracks) as Role[]) {
    const item = frame.tracks[who]!;
    if (!item.usable) continue;
    const [x, y, width, height] = item.box;
    const person = who === "you" || who === "opponent" || who === "holder";
    c.strokeStyle = colors[who];
    if (options.Targets && !person) c.strokeRect(x*w,y*h,width*w,height*h);
    if (options.Labels) {
      const title = roleNames[who], size = c.measureText(title).width + 10;
      const left = Math.min(w-size, x*w), top = Math.max(0, y*h-21);
      c.fillStyle = colors[who];
      c.fillRect(left,top,size,20);
      c.fillStyle = "#090909";
      c.fillText(title,left+5,top+15);
    }
    if (person && options.Skeleton) {
      for (const [a,b] of bones) {
        const p = item.points[a], q = item.points[b];
        if (!p || !q || Math.min(p[2],q[2]) < .45) continue;
        c.beginPath();
        c.moveTo(p[0]*w,p[1]*h);
        c.lineTo(q[0]*w,q[1]*h);
        c.stroke();
      }
    }
    if (options.Paths && person) {
      for (const i of [9,10,15,16]) {
        c.beginPath();
        let last = -1;
        for (const f of nearby) {
          const track = f.tracks[who], point = track?.points[i];
          if (!point || point[2] < .45 || !track?.usable || track.trackId !== item.trackId) { last = -1; continue; }
          if (f.time-last > .12) c.moveTo(point[0]*w,point[1]*h);
          else c.lineTo(point[0]*w,point[1]*h);
          last = f.time;
        }
        c.stroke();
      }
    }
  }
}

export function Replay({ report, video: external, time, onTime, current }: {
  report: Report; video: RefObject<HTMLVideoElement | null>; time: number; onTime: (value: number) => void;
  current?: Observation;
}) {
  const { videoId: id, config: { start, end } } = report;
  const video = useRef<HTMLVideoElement>(null);
  useImperativeHandle(external, () => video.current!, []);
  const canvas = useRef<HTMLCanvasElement>(null);
  const viewer = useRef<HTMLDivElement>(null);
  const [playing, setPlaying] = useState(false);
  const [loop, setLoop] = useState(false);
  const [options, setOptions] = useState<Options>({ Skeleton: true, Labels: true, Paths: false, Targets: true });
  const [error, setError] = useState("");
  const [frames, setFrames] = useState<Frame[]>([]);
  const block = Math.floor(time/4)*4;
  const gap = report.gaps.find((g) => time >= g.start && time <= g.end);

  useEffect(() => {
    const ac = new AbortController();
    segment(id, block, ac.signal).then((value) => {
      if (!ac.signal.aborted) { setFrames(value); setError(""); }
    }).catch(() => { if (!ac.signal.aborted) setError("Overlay unavailable. Reload to try again."); });
    return () => ac.abort();
  }, [id, block, report.revision]);

  useEffect(() => {
    const element = canvas.current!;
    const draw = () => plot(element, frames, time, options);
    draw();
    const observer = new ResizeObserver(draw);
    observer.observe(element);
    return () => observer.disconnect();
  }, [frames, time, options]);

  useEffect(() => {
    const el = video.current!;
    let handle = 0;
    const tick = () => {
      const stop = loop && current ? Math.min(end, current.end+.35) : end;
      if (el.currentTime >= stop) {
        if (loop && current) el.currentTime = Math.max(start, current.start-.35);
        else el.pause();
      }
      onTime(Math.max(start, Math.min(end, el.currentTime)));
      if (!el.paused) handle = requestAnimationFrame(tick);
    };
    if (playing) handle = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(handle);
  }, [video, current, playing, loop, onTime, start, end]);

  function seek(value: number) {
    const element = video.current;
    if (element) element.currentTime = Math.min(end, Math.max(start, value));
  }

  async function step(direction: number) {
    video.current!.pause();
    const target = video.current!.currentTime;
    const response = await fetch("/api/analysis/" + id + "/step?time=" + target);
    if (!response.ok) return setError("Frame index unavailable. Reload to retry.");
    const times: number[] = await response.json();
    const next = direction === 1 ? times.find((n) => n > target+.001) : times.findLast((n) => n < target-.001);
    seek(next ?? (direction === 1 ? end : start));
  }

  return (
    <div className="ar-playback" ref={viewer}>
      <div className="ar-film">
        <div style={{ aspectRatio: report.media.width + "/" + report.media.height,
          width: "min(100%, calc(var(--ar-height) * " + report.media.width / report.media.height + "))" }}>
          <video ref={video} playsInline muted preload="auto" src={streamUrl(id)} aria-label="Analyzed recording"
            onLoadedMetadata={() => seek(start)} onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)}
            onError={() => setError("Playback unavailable. Check the local worker and reload.")}
            onSeeked={(e) => onTime(e.currentTarget.currentTime)} />
          <canvas ref={canvas} aria-hidden="true" />
          {gap && <span className="ar-gap">{roleNames[gap.role]} · tracking gap</span>}
        </div>
      </div>
      <div className="ar-scrub">
        <input type="range" min={start} max={end} step="any" value={time} aria-label="Seek recording" aria-valuetext={clock(time)}
          onChange={(e) => { setLoop(false); seek(+e.target.value); }} />
        <span>{clock(time)} / {clock(end)}</span>
      </div>
      <div className="ar-controls">
        <button className="ws-icon" aria-label="Previous frame" onClick={() => step(-1)}><StepBack size={19}/></button>
        <button className="ws-icon" aria-label={playing ? "Pause" : "Play"} onClick={() => {
          const el = video.current!;
          if (el.paused) {
            if (el.currentTime >= end-.001) seek(start);
            void el.play();
          } else el.pause();
        }}>{playing ? <Pause size={20}/> : <Play size={20}/>}</button>
        <button className="ws-icon" aria-label="Next frame" onClick={() => step(1)}><StepForward size={19}/></button>
        <select className="ws-field" defaultValue="1" aria-label="Speed" onChange={(e) => {
          const player = video.current;
          if (player) player.playbackRate = +e.target.value;
        }}>
          {[.25,.5,.75,1,1.5,2].map((speed) => <option key={speed} value={speed}>{speed}×</option>)}
        </select>
        <button className="ws-btn" disabled={!current} aria-pressed={loop} onClick={() => {
          setLoop(!loop);
          if (!loop && current) seek(current.start-.35);
        }}>Loop</button>
        <button className="ws-icon" aria-label="Fullscreen" onClick={() => document.fullscreenElement ?
          document.exitFullscreen() : viewer.current?.requestFullscreen()}><Maximize size={18}/></button>
      </div>
      <div className="ar-controls">
        {(Object.keys(options) as (keyof Options)[]).map((k) => <label key={k}>
          <input type="checkbox" checked={options[k]} onChange={() => setOptions({...options,[k]:!options[k]})}/>{k}
        </label>)}
      </div>
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
