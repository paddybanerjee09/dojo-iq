import { useLayoutEffect, useRef, type KeyboardEvent } from "react";
import { ArrowUp } from "lucide-react";
import { addDays, duration, formatDate, startOfWeek, weekday } from "../dates";
import { folderPath } from "../model";
import { useWorkspace } from "../provider";
import { PeriodControls } from "./controls";
import { dayLabel, datesFrom, distance, monthLabel, shiftMonth, timeFor, type Selection } from "./history";
import { usePreview, VideoSummary } from "./preview";
import styles from "./calendars.module.css";

const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function Week({ selection }: { selection: Selection }) {
  const { date, today, byDate, select, inspect, basis, videoId } = selection;
  const { data: { preferences, folders } } = useWorkspace();
  const first = startOfWeek(date, preferences.weekStart);
  const last = addDays(first, 6);
  return (
    <section className={styles.week} aria-label="Weekly timeline">
      <header>
        <h2 className="ws-heading">Week</h2>
        <PeriodControls period="week" previous={() => select(addDays(date, -7))}
          next={last < selection.last ? () => select(addDays(date, 7)) : undefined}>
          <button className="ws-btn" onClick={() => select(today)}>Today</button>
        </PeriodControls>
        <p className="ws-muted">
          {formatDate(first, preferences)} – {formatDate(last, preferences)}
        </p>
      </header>
      <ol key={first} className="ws-enter">
        {datesFrom(first, 7).map((day) => (
          <li key={day} data-active={day === date}>
            <button className={styles.day} onClick={() => select(day)}
              aria-pressed={day === date} aria-current={day === today ? "date" : undefined}
              aria-label={dayLabel(day, preferences)} disabled={day > selection.last || day < "1900-01-01"}>
              {weekdays[weekday(day)]}
              <strong>{Number(day.slice(-2))}</strong>
            </button>
            <div>
              {byDate.get(day)?.map((video) => (
                <button key={video.id} className={styles.entry} data-active={videoId === video.id}
                  onClick={() => inspect(video)} aria-haspopup="dialog">
                  <span>{timeFor(video, basis, preferences)}</span>
                  <strong>{video.name}</strong>
                  <span>{duration(video.duration)}</span>
                  <span className={styles.path}>{folderPath(folders, video.folderId)}</span>
                </button>
              ))}
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

function Month({ selection }: { selection: Selection }) {
  const { date, today, byDate, select } = selection;
  const { data: { preferences } } = useWorkspace();
  const { overlay, preview } = usePreview();
  const calendar = useRef<HTMLDivElement>(null);
  const moving = useRef(false);
  const month = date.slice(0, 7);
  const first = startOfWeek(month + "-01", preferences.weekStart);
  const next = shiftMonth(month + "-01", 1);
  const cells = Math.ceil(distance(first, next) / 7) * 7;
  const count = byDate.get(date)?.length ?? 0;

  useLayoutEffect(() => {
    if (!moving.current) return;
    calendar.current?.querySelector<HTMLElement>('[aria-pressed="true"]')?.focus();
    moving.current = false;
  }, [date]);

  function onKeyDown(event: KeyboardEvent) {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const week = startOfWeek(date, preferences.weekStart);
    const actions: Record<string, () => string> = {
      ArrowLeft: () => addDays(date, -1),
      ArrowRight: () => addDays(date, 1),
      ArrowUp: () => addDays(date, -7),
      ArrowDown: () => addDays(date, 7),
      PageUp: () => shiftMonth(date, -1),
      PageDown: () => shiftMonth(date, 1),
      Home: () => week,
      End: () => addDays(week, 6),
    };
    const action = actions[event.key];
    if (!action) return;
    event.preventDefault();
    const target = action();
    if (target !== date && target <= selection.last && target >= "1900-01-01") {
      moving.current = true;
      select(target);
    }
  }

  return (
    <section className={styles.month} aria-label="Monthly calendar">
      <header>
        <h2 className="ws-heading" aria-live="polite">{monthLabel.format(new Date(date))}</h2>
        <PeriodControls period="month" previous={() => select(shiftMonth(date, -1))}
          next={next <= selection.last ? () => select(shiftMonth(date, 1)) : undefined} />
      </header>
      <div ref={calendar} onKeyDown={onKeyDown}>
        <div className={styles.weekdays} aria-hidden="true">
          {weekdays.map((_, i) => <span key={i}>{weekdays[(i + preferences.weekStart) % 7]}</span>)}
        </div>
        <div className={`${styles.days} ws-enter`} key={month} role="group"
          aria-label="Select a date. Use arrow keys to move through days, Page Up or Page Down to change month.">
          {datesFrom(first, cells).map((day) => {
            const videos = byDate.get(day) ?? [];
            const label = dayLabel(day, preferences);
            return (
              <button key={day} data-away={!day.startsWith(month)}
                disabled={day > selection.last || day < "1900-01-01"}
                aria-label={`${label}, ${videos.length} ${videos.length === 1 ? "video" : "videos"}`}
                aria-pressed={day === date} aria-current={day === today ? "date" : undefined}
                onClick={() => select(day)} tabIndex={day === date ? 0 : -1}
                {...videos.length > 0 && preview(() => (
                  <>
                    <h3 className="font-semibold mb-2">{label}</h3>
                    {videos.map((video) => <VideoSummary key={video.id} video={video} />)}
                  </>
                ))}>
                <strong>{Number(day.slice(-2))}</strong>
                {videos.slice(0, 2).map((video) => (
                  <span className={styles.video} key={video.id}>{video.name}</span>
                ))}
                {videos.length > 2 && <span className={styles.more}>+{videos.length - 2}</span>}
                {videos.length > 0 && <span className={styles.count}>{videos.length}</span>}
              </button>
            );
          })}
        </div>
      </div>
      {count > 0 && (
        <a className={styles.goToDay} href="#timeline-day">
          <ArrowUp size={16} aria-hidden="true" />
          {formatDate(date, preferences)} · View {count} {count === 1 ? "video" : "videos"}
        </a>
      )}
      {overlay}
    </section>
  );
}

export function Calendars({ selection }: { selection: Selection }) {
  return (
    <div className={styles.calendars}>
      <Week selection={selection} />
      <Month selection={selection} />
    </div>
  );
}
