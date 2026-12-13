import { Pause, Play, StepBack, StepForward } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { streamUrl } from "./api";
import type { Box, Media, Role } from "./contract";
import { clock } from "./selection";

export type Draft = { id: string; media: Media };

export function usePlayback(start: number, end: number, initial = start) {
  const video = useRef<HTMLVideoElement>(null);
  const [time, setTime] = useState(Math.max(start, Math.min(initial, end)));
  const [playing, setPlaying] = useState(false);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  function seek(seconds: number) {
    const el = video.current;
    if (!el) return;
    el.pause();
    el.currentTime = Math.max(start, Math.min(end, seconds));
    setTime(el.currentTime);
    setReady(!el.seeking && el.readyState >= 2);
  }

  function update(el: HTMLVideoElement) {
    if (el.seeking) return;
    if (el.currentTime >= end && !el.paused) {
      seek(end);
      return;
    }
    setTime(Math.max(start, Math.min(end, el.currentTime)));
    setReady(el.readyState >= 2);
  }

  // Follow presentation time, including variable frame rates and the trimmed end.
  useEffect(() => {
    if (!playing) return;
    const el = video.current!;
    let handle: number;
    function tick() {
      if (el.paused) return;
      if (el.currentTime >= end) {
        el.pause();
        el.currentTime = end;
        return;
      }
      setTime(el.currentTime);
      handle = requestAnimationFrame(tick);
    }
    tick();
    return () => cancelAnimationFrame(handle);
  }, [playing, end]);

  return { video, time, playing, ready, failed, start, end, seek,
    events: {
      onLoadedMetadata() { seek(time); },
      onLoadedData() { update(video.current!); },
      onSeeked() { update(video.current!); },
      onPlay() { setPlaying(true); },
      onPause() { setPlaying(false); update(video.current!); },
      onError() { setReady(false); setPlaying(false); setFailed(true); },
    },
    toggle() {
      const el = video.current!;
      if (!el.paused) return el.pause();
      if (el.currentTime >= end - .001 || el.ended) seek(start);
      void el.play().catch((error) => {
        if (error.name !== "AbortError") setFailed(true);
      });
    },
    reload() { setFailed(false); video.current?.load(); },
  };
}

export function SelectionPlayer({ id, media, playback, children }: Draft & {
  playback: ReturnType<typeof usePlayback>;
  children?: ReactNode;
}) {
  const [ratio, setRatio] = useState(media.width / media.height);
  const { video, time, playing, ready, failed, start, end, seek, events, toggle, reload } = playback;
  return (
    <div className="aw-view">
      <div className="aw-matte">
        <div className="aw-frame" style={{ aspectRatio: ratio, maxWidth: ratio * 57 + "svh" }}>
          <video ref={video} src={streamUrl(id)} muted playsInline preload="auto" aria-label="Training footage"
            {...events} onLoadedMetadata={(e) => {
              setRatio(e.currentTarget.videoWidth / e.currentTarget.videoHeight);
              events.onLoadedMetadata();
            }} />
          {children}
        </div>
        {!ready && !failed && <p role="status">Loading frame…</p>}
        {failed && <div role="alert">Couldn’t play this video. Check the local service.
          <button className="ws-btn" type="button" onClick={reload}>Retry</button>
        </div>}
      </div>
      <div className="aw-transport">
        <input type="range" aria-label="Video position" aria-valuetext={clock(time)}
          step=".001" min={start} max={end} value={time} disabled={failed}
          onChange={(e) => seek(e.currentTarget.valueAsNumber)} />
        <div>
          <button type="button" className="ws-icon" aria-label="Back 0.1 seconds" title="Back 0.1 seconds"
            disabled={!ready || time <= start} onClick={() => seek(time - .1)}><StepBack size={18} /></button>
          <button type="button" className="ws-icon" aria-label={playing ? "Pause" : "Play"} onClick={toggle}
            disabled={!ready}>{playing ? <Pause size={20} /> : <Play size={20} />}</button>
          <button type="button" className="ws-icon" aria-label="Forward 0.1 seconds" title="Forward 0.1 seconds"
            disabled={!ready || time >= end} onClick={() => seek(time + .1)}><StepForward size={18} /></button>
          <span>{clock(time)} <span className="ws-muted">/ {clock(end)}</span></span>
        </div>
      </div>
    </div>
  );
}

export function Highlight({ box: [x, y, width, height], role, label }: {
  box: Box; role?: Role; label: string;
}) {
  return (
    <span className="aw-box" data-role={role} aria-hidden="true"
      style={{ left: x * 100 + "%", top: y * 100 + "%", width: width * 100 + "%", height: height * 100 + "%" }}>
      <span data-top={y < .14} data-right={x + width > .8 || (role === "pad1" && x > .3)}
        data-below={role?.startsWith("pad") && y + height < .8}>{label}</span>
    </span>
  );
}
