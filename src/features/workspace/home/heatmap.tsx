import Link from "next/link";
import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { addDays, formatDate, fullDate, startOfWeek } from "../dates";
import type { VideoRecord } from "../model";
import { useWorkspace } from "../provider";
import styles from "./heatmap.module.css";

const months = new Intl.DateTimeFormat("en", { timeZone: "UTC", month: "short" });
const labels = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function describe(videos: VideoRecord[]) {
  const total = videos.reduce((sum, video) => sum + video.duration, 0);
  return `${videos.length} ${videos.length === 1 ? "video" : "videos"} submitted · ${Math.floor(total / 60)} min ${total % 60} sec`;
}

export function Heatmap({ start, submissions }: {
  start: string;
  submissions: Map<string, VideoRecord[]>;
}) {
  const { data: { preferences }, today } = useWorkspace();
  const { weekStart } = preferences;
  const first = startOfWeek(start, weekStart);
  const weeks = Math.floor((Date.parse(today) - Date.parse(first)) / 604800000) + 1;
  const viewport = useRef<HTMLDivElement>(null);
  const [cursor, setCursor] = useState(today);
  const [hint, setHint] = useState<{ date: string; left: number; top: number }>();
  useEffect(() => {
    const grid = viewport.current!;
    const recent = () => { grid.scrollLeft = grid.scrollWidth; };
    recent();
    window.addEventListener("resize", recent);
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        grid.dataset.visible = "";
        observer.disconnect();
      }
    });
    observer.observe(grid);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", recent);
    };
  }, [weekStart]);

  function show(target: HTMLElement, date: string) {
    const rect = target.getBoundingClientRect();
    const left = Math.min(window.innerWidth - 128, Math.max(128, rect.left + rect.width / 2));
    setHint({ date, left, top: rect.top < 160 ? rect.bottom + 8 : rect.top - 76 });
  }

  function move(event: KeyboardEvent, date: string) {
    const steps: Record<string, number> = { ArrowLeft: -7, ArrowRight: 7, ArrowUp: -1, ArrowDown: 1 };
    if (event.key === "Escape") return setHint(undefined);
    if (!(event.key in steps) && event.key !== "Home" && event.key !== "End") return;
    event.preventDefault();
    const next = event.key === "Home" ? start : event.key === "End" ? today : addDays(date, steps[event.key]);
    viewport.current?.querySelector<HTMLElement>(`[data-day="${next}"]`)?.focus();
  }

  return (
    <>
      <div className={styles.viewport} ref={viewport} role="group" aria-label="Daily video submissions, last 12 months"
        onScroll={() => setHint(undefined)} onMouseLeave={() => setHint(undefined)}>
        <div className={styles.grid} style={{ "--weeks": weeks } as CSSProperties}>
          <div className={styles.labels} aria-hidden>
            <span />
            {labels.map((_, i) => <span key={i}>{i % 2 ? "" : labels[(i + weekStart) % 7]}</span>)}
          </div>
          {Array.from({ length: weeks }, (_, i) => {
            const week = addDays(first, i * 7);
            const end = addDays(week, 6);
            const month = end.slice(0, 7) !== addDays(week, -1).slice(0, 7);
            const label = i === 0 && Number(start.slice(-2)) <= 17 ? start
              : month && i < weeks - 1 ? end : "";
            return (
              <div key={week} className={styles.week} style={{ animationDelay: i * 6 + "ms" }}>
                <span>{label && months.format(new Date(label))}</span>
                {labels.map((_, day) => {
                  const date = addDays(week, day);
                  if (date < start || date > today) return <span key={day} />;
                  const videos = submissions.get(date) ?? [];
                  const props = {
                    className: styles.cell,
                    "data-day": date,
                    "data-level": Math.min(4, videos.length),
                    "aria-current": date === today ? "date" as const : undefined,
                    "aria-label": fullDate(date) + ", " + describe(videos),
                    tabIndex: date === cursor ? 0 : -1,
                    onMouseEnter: (event: React.MouseEvent<HTMLElement>) => show(event.currentTarget, date),
                    onMouseLeave: () => setHint(undefined),
                    onFocus: (event: React.FocusEvent<HTMLElement>) => { setCursor(date); show(event.currentTarget, date); },
                    onBlur: () => setHint(undefined),
                    onKeyDown: (event: KeyboardEvent) => move(event, date),
                  };
                  return videos.length
                    ? <Link key={date} {...props} prefetch={false} href={`/app/timeline?date=${date}&basis=submission`} />
                    : <button key={date} {...props} onClick={(event) => show(event.currentTarget, date)} />;
                })}
              </div>
            );
          })}
        </div>
      </div>
      <div className={styles.caption}>
        <span>{formatDate(start, preferences)} – {formatDate(today, preferences)}</span>
        <span className={styles.legend} aria-label="Intensity from zero to four or more submissions">
          Less {[0, 1, 2, 3, 4].map((n) => <i key={n} data-level={n} />)} More
        </span>
      </div>
      {hint && (
        <div role="tooltip" className={styles.hint} style={{ left: hint.left, top: hint.top }}>
          <strong>{fullDate(hint.date)}</strong>{describe(submissions.get(hint.date) ?? [])}
        </div>
      )}
    </>
  );
}
