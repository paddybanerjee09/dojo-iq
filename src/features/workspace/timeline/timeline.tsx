"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { FolderOpen } from "lucide-react";
import { duration, formatDate, groupVideos, localDate, validDate } from "../dates";
import { Dialog } from "../dialog";
import { folderPath, type VideoRecord } from "../model";
import { useWorkspace } from "../provider";
import { timeFor, type Basis, type Selection } from "./history";
import { Rail } from "./rail";
import { Analytics } from "./analytics";
import { Calendars } from "./calendars";
import styles from "./timeline.module.css";

function locate(video: VideoRecord) {
  return "/app/directory?video=" + encodeURIComponent(video.id);
}

function VideoDetails({ video, close }: { video: VideoRecord; close: () => void }) {
  const { data: { folders, preferences } } = useWorkspace();
  const submitted = localDate(video.submittedAt, preferences.timezone);
  return (
    <Dialog title={video.name} onClose={close}>
      <dl className={styles.details}>
        <dt>Training</dt>
        <dd>{formatDate(video.trainingDate, preferences)} · {timeFor(video, "training", preferences)}</dd>
        <dt>Submitted</dt>
        <dd>{formatDate(submitted, preferences)} · {timeFor(video, "submission", preferences)}</dd>
        <dt>Duration</dt><dd>{duration(video.duration)}</dd>
        <dt>Martial art</dt><dd>{video.martialArt}</dd>
        <dt>Training type</dt><dd>{video.trainingType}</dd>
        <dt>Folder</dt><dd>{folderPath(folders, video.folderId)}</dd>
        {video.tags.length > 0 && <><dt>Tags</dt><dd>{video.tags.join(", ")}</dd></>}
        {video.notes && <><dt>Notes</dt><dd>{video.notes}</dd></>}
      </dl>
      {video.localAnalysis && <Link className="ws-btn mr-2" href={"/app/analysis/" + video.id}>
        Open analysis
      </Link>}
      <Link href={locate(video)} className="ws-btn ws-primary">
        <FolderOpen size={17} aria-hidden="true" /> View in Directory
      </Link>
    </Dialog>
  );
}

function DayVideos({ selection }: { selection: Selection }) {
  const { data: { preferences, folders } } = useWorkspace();
  const { byDate, date, basis, inspect, videoId } = selection;
  const videos = byDate.get(date) ?? [];
  if (!videos.length) {
    return <p className={styles.empty}>
      {!byDate.size ? "No training history yet. Logged videos will appear here."
        : basis === "submission" ? "No submissions on this day." : "No videos recorded on this day."}
    </p>;
  }
  return (
    <ul className={styles.dayList} aria-label={`Videos for ${formatDate(date, preferences)}`}>
      {videos.map((video) => (
        <li key={video.id} data-selected={video.id === videoId}>
          <button onClick={() => inspect(video)} aria-haspopup="dialog">
            <span>{timeFor(video, basis, preferences)}</span>
            <strong>{video.name}</strong>
            <span className="ws-muted">{folderPath(folders, video.folderId)}</span>
            <span>{duration(video.duration)}</span>
          </button>
          <Link href={locate(video)} className="ws-icon" title="View in Directory"
            aria-label={`Locate ${video.name} in Directory`}>
            <FolderOpen size={18} aria-hidden="true" />
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function Timeline() {
  const { data: { videos, preferences }, today } = useWorkspace();
  const params = useSearchParams();
  const [inspecting, setInspecting] = useState<string>();
  const basis = params.get("basis") === "submission" ? "submission" : "training";
  const byDate = useMemo(() => groupVideos(videos, basis, preferences.timezone),
    [videos, basis, preferences.timezone]);
  const video = videos.find((item) => item.id === params.get("video"));
  const last = [today, ...byDate.keys()].sort().at(-1)!;
  const requested = params.get("date") ?? "";
  const date = video ? dateFor(video, basis)
    : validDate(requested) && requested >= "1900-01-01" && requested <= last ? requested : today;

  function dateFor(item: VideoRecord, mode: Basis) {
    return mode === "training" ? item.trainingDate : localDate(item.submittedAt, preferences.timezone);
  }

  function select(day: string, mode: Basis = basis, item?: VideoRecord) {
    const query = new URLSearchParams({ date: day > last ? last : day < "1900-01-01" ? "1900-01-01" : day });
    if (mode === "submission") query.set("basis", mode);
    if (item) query.set("video", item.id);
    window.history.replaceState(null, "", "?" + query);
  }

  const selection: Selection = {
    date, today, last, basis, byDate, videoId: video?.id,
    select: (day) => select(day),
    inspect: (item) => {
      select(dateFor(item, basis), basis, item);
      setInspecting(item.id);
    },
  };

  return (
    <div className={styles.timeline}>
      <div className={styles.top}>
        <h1 className="ws-title">Timeline</h1>
        <div role="group" aria-label="Group videos by" className={styles.segment}>
          {(["training", "submission"] as const).map((mode) => (
            <button key={mode} aria-pressed={basis === mode}
              onClick={() => select(video ? dateFor(video, mode) : date, mode, video)}>
              {mode === "training" ? "Training date" : "Submission date"}
            </button>
          ))}
        </div>
      </div>
      <section className={styles.history} aria-label="Daily history" id="timeline-day" tabIndex={-1}>
        <Rail selection={selection} />
        <DayVideos selection={selection} />
      </section>
      <Calendars selection={selection} />
      <Analytics />
      {video && inspecting === video.id && (
        <VideoDetails video={video} close={() => setInspecting(undefined)} />
      )}
    </div>
  );
}
