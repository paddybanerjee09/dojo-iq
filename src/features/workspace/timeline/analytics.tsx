import { useMemo, useState, type KeyboardEvent, type PointerEvent } from "react";
import { duration, formatDate } from "../dates";
import type { Range, UserPreferences } from "../model";
import { useWorkspace } from "../provider";
import { aggregate, type Bucket } from "./aggregate";
import shared from "./timeline.module.css";
import styles from "./analytics.module.css";

const ranges: Record<Range, string> = {
  "7d": "7 days", "30d": "30 days", "90d": "90 days", "1y": "1 year", all: "All time",
};
const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const month = new Intl.DateTimeFormat("en-US", { month: "short", timeZone: "UTC" });

type Metric = "count" | "seconds" | "average";
const metricNames = {
  count: "Analysis frequency", seconds: "Total footage duration", average: "Average video duration",
};

function tickLabel(day: string, monthly: boolean, preferences: UserPreferences) {
  if (monthly) return month.format(new Date(day)) + " ’" + day.slice(2, 4);
  if (preferences.dateFormat === "iso") return day.slice(5);
  const label = formatDate(day, preferences);
  return label.slice(0, preferences.dateFormat === "short" ? -6 : -5);
}

function Plot({ buckets, interval, metric }: {
  buckets: Bucket[];
  interval: string;
  metric: Metric;
}) {
  const { data: { preferences } } = useWorkspace();
  const [hover, setHover] = useState<number>();
  const bars = metric === "count";
  const count = buckets.length;
  const values = buckets.map((item) => item[metric] / (bars ? 1 : 60));
  const max = 2 * Math.max(1, Math.ceil(Math.max(...values) / 2));
  const x = (i: number) => (i + 0.5) * 100 / count;
  const y = (i: number) => 100 * (1 - values[i] / max);
  const labels = Array.from({ length: Math.min(count, 5) }, (_, i) =>
    Math.round(i * (count - 1) / Math.max(1, Math.min(count - 1, 4))));
  const index = Math.min(hover ?? count - 1, count - 1);
  const item = buckets[index];
  const date = formatDate(item.first, preferences)
    + (item.last !== item.first ? " – " + formatDate(item.last, preferences) : "");
  const value = bars ? `${item.count} ${item.count === 1 ? "video" : "videos"}`
    : metric === "average" && !item.count ? "No submissions"
    : duration(item[metric]);

  function point(event: PointerEvent) {
    const box = event.currentTarget.getBoundingClientRect();
    const position = (event.clientX - box.left) / box.width;
    setHover(Math.max(0, Math.min(Math.floor(position * count), count - 1)));
  }

  function move(event: KeyboardEvent) {
    if (event.key === "Escape") {
      setHover(undefined);
      return;
    }
    const keys: Record<string, number> = {
      ArrowLeft: index - 1, ArrowDown: index - 1,
      ArrowRight: index + 1, ArrowUp: index + 1,
      Home: 0, End: count - 1,
    };
    if (keys[event.key] === undefined) return;
    event.preventDefault();
    setHover(Math.max(0, Math.min(keys[event.key], count - 1)));
  }

  return (
    <div className={styles.chart}>
      <p className="ws-muted">
        {metric === "average" ? `Minutes per video by ${interval}` : `${bars ? "Videos" : "Minutes"} per ${interval}`}
      </p>
      <div className={styles.plot} role="slider" tabIndex={0} aria-label={metricNames[metric]}
        aria-valuemin={1} aria-valuemax={count} aria-valuenow={index + 1} aria-valuetext={date + ", " + value}
        onPointerDown={point} onPointerMove={point}
        onPointerLeave={(event) => { if (event.pointerType === "mouse") setHover(undefined); }}
        onFocus={() => setHover((i) => i ?? count - 1)} onBlur={() => setHover(undefined)}
        onKeyDown={move}>
        {[0, 1, 2].map((step) => (
          <span className={styles.gridline} key={step}
            style={{ bottom: step * 50 + "%" }}><span>{max * step / 2}</span></span>
        ))}
        {labels.map((index, i) => (
          <span className={styles.label} key={index} data-secondary={i % 2 !== 0 && labels.length >= 4}
            style={{ left: `clamp(1rem, ${x(index)}%, 100% - 1rem)` }}>
            {tickLabel(buckets[index].first, interval === "month", preferences)}
          </span>
        ))}
        {!bars && (
          <svg className={styles.line} viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
            <polyline points={values.map((_, i) => `${x(i)},${y(i)}`).join(" ")}
              vectorEffect="non-scaling-stroke" pathLength="1" stroke="currentColor"
              strokeWidth="2" strokeLinejoin="round" fill="none" />
          </svg>
        )}
        {values.map((_, i) => bars ? (
          <span key={i} className={styles.bar} data-hover={hover === i}
            style={{ left: x(i) + "%", bottom: 0, width: 65 / count + "%", height: 100 - y(i) + "%" }} />
        ) : (
          <span key={i} className={styles.dot} data-hover={hover === i}
            style={{ left: x(i) + "%", top: y(i) + "%" }} />
        ))}
        {hover !== undefined && (
          <>
            <span className={styles.guide} style={{ left: x(index) + "%" }} />
            <span className={styles.tooltip} style={{ left: `clamp(6rem, ${x(index)}%, 100% - 6rem)` }}>
              {date}<strong>{value}</strong>
            </span>
          </>
        )}
      </div>
    </div>
  );
}

export function Analytics() {
  const { data: { videos, preferences }, today } = useWorkspace();
  const [range, setRange] = useState(preferences.timelineRange);
  const [average, setAverage] = useState(false);
  const stats = useMemo(() => aggregate(videos, today, range, preferences),
    [videos, today, range, preferences]);

  return (
    <section className={styles.analytics} aria-label="Training analytics">
      <header>
        <div>
          <h2 className="ws-heading">Training analytics</h2>
          <p className="ws-muted">
            Submitted {formatDate(stats.first, preferences)} – {formatDate(today, preferences)}
          </p>
        </div>
        <div role="group" aria-label="Analytics date range" className={shared.segment}>
          {(Object.keys(ranges) as Range[]).map((key) => (
            <button key={key} aria-pressed={range === key} onClick={() => setRange(key)}>{ranges[key]}</button>
          ))}
        </div>
      </header>
      <dl className={styles.stats} aria-live="polite">
        <div><dt>Videos per active day</dt><dd>{stats.count ? stats.perDay.toFixed(1) : "—"}</dd></div>
        <div><dt>Average video length</dt><dd>{stats.count ? duration(stats.average) : "—"}</dd></div>
        <div><dt>Total footage</dt><dd>{duration(stats.seconds)}</dd></div>
        <div><dt>Most active weekday</dt><dd>{stats.busiest.map((i) => weekdays[i]).join(", ") || "—"}</dd></div>
      </dl>
      <div className={styles.charts}>
        <section>
          <header><h3>Analysis frequency</h3></header>
          <Plot key={range} buckets={stats.buckets} interval={stats.interval} metric="count" />
        </section>
        <section>
          <header>
            <h3>Footage duration</h3>
            <div role="group" aria-label="Duration metric" className={shared.segment}>
              <button aria-pressed={!average} onClick={() => setAverage(false)}>Total</button>
              <button aria-pressed={average} onClick={() => setAverage(true)}>Average</button>
            </div>
          </header>
          <Plot key={range + average} buckets={stats.buckets} interval={stats.interval}
            metric={average ? "average" : "seconds"} />
        </section>
      </div>
    </section>
  );
}
