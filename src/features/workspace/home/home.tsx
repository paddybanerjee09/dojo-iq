"use client";

import Link from "next/link";
import { Activity, ArrowUpRight, Clapperboard, Clock3, Pencil, ScanLine, Video } from "lucide-react";
import { UploadButton } from "../directory/upload-button";
import { Avatar } from "../avatar";
import { duration, formatDate, groupVideos, localDate, streaks, yearStart } from "../dates";
import { folderPath, type VideoRecord } from "../model";
import { useWorkspace } from "../provider";
import { Heatmap } from "./heatmap";
import styles from "./home.module.css";

function totalTime(videos: VideoRecord[]) {
  const seconds = videos.reduce((sum, video) => sum + video.duration, 0);
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor(seconds / 60) % 60;
  return hours ? `${hours}h ${minutes}m` : `${minutes}m ${seconds % 60}s`;
}

export function Home() {
  const { today, timeline, analysisEnabled, data: { profile, preferences, videos, folders } } = useWorkspace();
  const submissions = groupVideos(videos, "submission", preferences.timezone);
  const { current, last } = streaks(submissions.keys(), today);
  const start = yearStart(today);
  const period = [...submissions.keys()].filter((date) => date >= start && date <= today);
  const { longest } = streaks(period, today);
  const count = period.reduce((n, date) => n + submissions.get(date)!.length, 0);
  const recent = videos.toSorted((a, b) => b.submittedAt.localeCompare(a.submittedAt)).slice(0, 3);
  const sports = [profile.martialArt, ...profile.additionalArts].filter(Boolean);

  return (
    <div className={styles.home}>
      <section aria-label="Athlete overview">
        <div className={styles.athlete}>
          <div className={styles.identity}>
            <Avatar profile={profile} size={100} />
            <div>
              <h1 className="ws-title">{profile.displayName}</h1>
              <p className="ws-muted">@{profile.username}</p>
              {(sports.length > 0 || profile.experience) && <p className={styles.sports}>
                {sports.length > 0 && <strong>{sports.join(" · ")}</strong>}
                {profile.experience && <span>{profile.experience}</span>}
              </p>}
            </div>
          </div>
          <Link href="/app/profile?edit=1" className={`ws-btn ${styles.edit}`}>
            <Pencil size={15} />Edit Profile
          </Link>
          <div className={styles.streak}>
            <div><Activity size={20} />Training log streak</div>
            <p key={current} className="ws-enter">{current} <span>{current === 1 ? "day" : "days"}</span></p>
          </div>
          <dl className={styles.stats}>
            {[
              ["Videos submitted", videos.length],
              ["Total footage", totalTime(videos)],
              ["Last activity", last ? formatDate(last, preferences) : "No activity"],
              ["Member since", formatDate(profile.memberSince, preferences)],
            ].map(([label, value], index) => (
              <div key={label} className="ws-enter" style={{ animationDelay: index * 35 + "ms" }}>
                <dt>{label}</dt><dd>{value}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div className={styles.action}>
          {analysisEnabled && <Link href="/app/analysis" className="ws-btn ws-primary">
            <ScanLine size={18} aria-hidden="true" />Analyze Video
          </Link>}
          <UploadButton parent={null} secondary={analysisEnabled} />
          <span>Only you can view your footage.</span>
        </div>
      </section>
      <section className={styles.activity} aria-labelledby="activity">
        <div className={styles.row}>
          <h2 className="ws-heading" id="activity">Training activity</h2>
          <Link href={timeline}>View Timeline <ArrowUpRight size={17} /></Link>
        </div>
        <div className={styles.summary}>
          <span><b>{count}</b> {count === 1 ? "submission" : "submissions"}</span>
          <span><b>{period.length}</b> active {period.length === 1 ? "day" : "days"}</span>
          <span>Longest streak <b>{longest}</b> {longest === 1 ? "day" : "days"}</span>
        </div>
        <Heatmap start={start} submissions={submissions} />
      </section>
      <section aria-labelledby="recent">
        <div className={styles.row}>
          <h2 className="ws-heading" id="recent">Recent submissions</h2>
          <Link href="/app/directory">Open Directory <ArrowUpRight size={17} /></Link>
        </div>
        {!recent.length && <p className="ws-muted py-5">No submissions yet. Your logged videos will appear here.</p>}
        {recent.map((video) => (
          <Link key={video.id} className={styles.recent} href={`/app/directory?video=${encodeURIComponent(video.id)}`}>
            <Clapperboard size={19} />
            <strong>{video.name}</strong>
            <span title={folderPath(folders, video.folderId)}>{folderPath(folders, video.folderId)}</span>
            <span><Clock3 size={15} />{duration(video.duration)}</span>
            <span>{formatDate(localDate(video.submittedAt, preferences.timezone), preferences)}</span>
            <Video size={18} />
          </Link>
        ))}
      </section>
    </div>
  );
}
