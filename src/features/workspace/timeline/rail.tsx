import { useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import { addDays, duration, formatDate, weekday } from "../dates";
import { useWorkspace } from "../provider";
import { PeriodControls } from "./controls";
import { dayLabel, distance, timeFor, type Selection } from "./history";
import { usePreview, VideoSummary } from "./preview";
import styles from "./timeline.module.css";

const step = 44;
const shortMonth = new Intl.DateTimeFormat("en-US", { month: "short", timeZone: "UTC" });

function centerDate(el: HTMLDivElement, index: number, animate: boolean) {
  const left = (index + 0.5) * step - el.clientWidth / 2;
  el.scrollTo({
    left,
    behavior: animate && Math.abs(left - el.scrollLeft) < step * 48 ? "smooth" : "instant",
  });
}

export function Rail({ selection }: { selection: Selection }) {
  const { date, today, byDate, select, inspect, videoId } = selection;
  const { data: { preferences }, reducedMotion } = useWorkspace();
  const { preview, overlay } = usePreview();
  const track = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; start: number; moving: boolean } | null>(null);
  const moveFocus = useRef(false);
  const positioned = useRef(false);
  const first = [addDays(today, -34), date, ...byDate.keys()].sort()[0];
  const count = distance(first, selection.last) + 1;
  const activeIndex = distance(first, date);
  const [center, setCenter] = useState(activeIndex);

  // Render just the visible stretch plus a buffer. A backdated video can
  // otherwise turn a single year of sample data into thousands of buttons.
  const start = Math.max(center - 48, 0);
  const end = Math.min(center + 48, count - 1);
  const indices = Array.from({ length: end - start + 1 }, (_, i) => start + i);
  if (activeIndex < start) indices.unshift(activeIndex);
  if (activeIndex > end) indices.push(activeIndex);

  useLayoutEffect(() => {
    const rail = track.current!;
    centerDate(rail, activeIndex, positioned.current && !reducedMotion);
    positioned.current = true;
    if (moveFocus.current) {
      track.current?.querySelector<HTMLElement>('[aria-pressed="true"]')?.focus({ preventScroll: true });
      moveFocus.current = false;
    }
    // Recenter after a change of orientation without fighting manual panning.
    const resize = () => centerDate(rail, activeIndex, false);
    window.addEventListener("resize", resize);
    return () => window.removeEventListener("resize", resize);
  }, [date, activeIndex, reducedMotion]);

  function keyDown(event: KeyboardEvent) {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const offsets: Record<string, number> = {
      ArrowLeft: -1, ArrowRight: 1, PageUp: -7, PageDown: 7,
      Home: -activeIndex, End: count - activeIndex - 1,
    };
    const offset = offsets[event.key];
    if (offset === undefined) return;
    event.preventDefault();
    const next = addDays(first, Math.max(0, Math.min(activeIndex + offset, count - 1)));
    if (next === date) return;
    moveFocus.current = true;
    select(next);
  }

  return (
    <>
      <div className={styles.bar}>
        <h2 className={styles.dayName} aria-live="polite">{dayLabel(date, preferences)}</h2>
        <PeriodControls period="day" previous={() => select(addDays(date, -1))}
          next={date < selection.last ? () => select(addDays(date, 1)) : undefined}>
          <button className="ws-btn" onClick={() => date === today
            ? centerDate(track.current!, activeIndex, !reducedMotion) : select(today)}>
            Today
          </button>
        </PeriodControls>
      </div>
      <span id="timeline-keys" className="sr-only">
        Use Left and Right to change day, Page Up or Page Down to move a week and Tab to inspect videos.
      </span>
      <div ref={track} className={styles.track} role="group" aria-label="Video timeline"
        aria-describedby="timeline-keys"
        onKeyDown={keyDown}
        onScroll={({ currentTarget }) => {
          const index = Math.floor((currentTarget.scrollLeft + currentTarget.clientWidth / 2) / step);
          if (Math.abs(index - center) > 16) setCenter(index);
        }}
        onPointerDown={({ pointerType, currentTarget, clientX, button }) => {
          if (pointerType === "mouse" && button === 0) {
            drag.current = { x: clientX, start: currentTarget.scrollLeft, moving: false };
          }
        }}
        onPointerMove={({ currentTarget, clientX, pointerId, buttons }) => {
          if (!drag.current || buttons !== 1) return;
          const delta = drag.current.x - clientX;
          if (!drag.current.moving && Math.abs(delta) > 4) {
            currentTarget.setPointerCapture(pointerId);
            drag.current.moving = true;
            currentTarget.dataset.dragging = "";
          }
          if (drag.current.moving) currentTarget.scrollLeft = drag.current.start + delta;
        }}
        onLostPointerCapture={({ currentTarget }) => {
          delete currentTarget.dataset.dragging;
          drag.current = null;
        }}
      >
        <div className={styles.scale} style={{ width: step * count }}>
          {indices.map((i) => {
            const day = addDays(first, i);
            const videos = byDate.get(day) ?? [];
            const isMonth = day.endsWith("-01") || i === 0;
            const major = isMonth || weekday(day) === preferences.weekStart;
            const label = dayLabel(day, preferences);
            return (
              <div key={day} className={styles.tick} data-active={day === date}
                data-major={major} data-current={day === today}
                style={{ left: step * i, width: step }}>
                <button aria-label={`${label}, ${videos.length} ${videos.length === 1 ? "video" : "videos"}`}
                  className={styles.tickDate} tabIndex={day === date ? 0 : -1}
                  aria-pressed={day === date} aria-current={day === today ? "date" : undefined}
                  onClick={() => select(day)}>
                  <span>{Number(day.slice(-2))}</span>
                  {day === today ? <b>Today</b> : isMonth && (
                    <b>{shortMonth.format(new Date(day))} {day.slice(0, 4)}</b>
                  )}
                </button>
                <div className={styles.markers}>
                  {videos.slice(0, videos.length > 3 ? 2 : 3).map((video) => (
                    <button key={video.id} className={styles.marker}
                      data-selected={video.id === videoId}
                      tabIndex={day === date ? 0 : -1}
                      aria-label={`Inspect ${video.name}, ${selection.basis} ${formatDate(day, preferences)}, ${timeFor(video, selection.basis, preferences)}, ${duration(video.duration)}`}
                      aria-haspopup="dialog"
                      {...preview(() => <VideoSummary video={video} />)}
                      onClick={() => inspect(video)}
                    />
                  ))}
                  {videos.length > 3 && (
                    <button className={styles.overflow} tabIndex={day === date ? 0 : -1}
                      aria-label={`Show all ${videos.length} videos on ${label}`}
                      onClick={() => select(day)}>+{videos.length - 2}</button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
      {overlay}
    </>
  );
}
