"use client";

import { Pencil } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { Avatar } from "../avatar";
import { formatDate } from "../dates";
import { useWorkspace } from "../provider";
import { ProfileEditor } from "./profile-editor";
import styles from "./profile.module.css";

export function Profile() {
  const { data: { profile, preferences }, profileDraft } = useWorkspace();
  const editing = useSearchParams().get("edit") === "1";
  const details = [
    ["Primary martial art", profile.martialArt],
    ["Additional martial arts", profile.additionalArts.join(", ")],
    ["Experience level", profile.experience],
    ["Years of experience", profile.years?.toString()],
    ["Gym or club", profile.gym],
    ["Preferred stance", profile.stance],
  ];

  function edit(open: boolean) {
    window.history.replaceState(null, "", open ? "/app/profile?edit=1" : "/app/profile");
  }

  return (
    <>
      <div className={styles.header}>
        <h1 className="ws-title">Profile</h1>
        <button className="ws-btn" onClick={() => edit(true)}>
          <Pencil size={16} aria-hidden="true" /> Edit Profile
        </button>
      </div>
      {profileDraft && !editing && <p className="ws-muted mb-4">You have unsaved changes. Open Edit Profile to resume.</p>}
      <div className={styles.content}>
        <section className={styles.identity}>
          <Avatar profile={profile} size={112} />
          <div>
            <h2 className={styles.name}>{profile.displayName}</h2>
            <p className="ws-muted">@{profile.username}</p>
          </div>
          {profile.bio && <p className={styles.bio}>{profile.bio}</p>}
          <p className="ws-muted">
            Member since <time dateTime={profile.memberSince}>{formatDate(profile.memberSince, preferences)}</time>
          </p>
        </section>
        <section className={styles.training}>
          <h2 className="ws-heading">Training background</h2>
          <dl>
            {details.map(([label, value]) => (
              <div key={label}>
                <dt className="ws-muted">{label}</dt>
                <dd>{value || <span className="ws-muted">Not set</span>}</dd>
              </div>
            ))}
          </dl>
        </section>
      </div>
      {editing && <ProfileEditor onClose={() => edit(false)} />}
    </>
  );
}
