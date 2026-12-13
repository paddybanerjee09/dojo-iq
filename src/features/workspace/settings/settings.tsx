"use client";

import { ChevronRight, Database, FlaskConical, PanelsTopLeft, SlidersHorizontal, UserRound } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Avatar } from "../avatar";
import { useWorkspace } from "../provider";
import { Development, Privacy } from "./data-settings";
import { Appearance, Training } from "./preferences";
import styles from "./settings.module.css";

const categories = [
  { id: "account", title: "Account", icon: UserRound, content: Account },
  { id: "appearance", title: "Appearance", icon: PanelsTopLeft, content: Appearance },
  { id: "training", title: "Training preferences", icon: SlidersHorizontal, content: Training },
  { id: "privacy", title: "Privacy and data", icon: Database, content: Privacy },
];
if (process.env.NODE_ENV === "development") {
  categories.push({ id: "development", title: "Development", icon: FlaskConical, content: Development });
}

export function Settings() {
  const selected = useSearchParams().get("section");
  const active = categories.find((category) => category.id === selected) ?? categories[0];
  const Content = active.content;

  return (
    <>
      <h1 className="ws-title">Settings</h1>
      <div className={styles.layout}>
        <nav className={styles.nav} aria-label="Settings categories">
          {categories.map(({ id, title, icon: Icon }) => (
            <Link key={id} href={`/app/settings?section=${id}`} scroll={false}
              aria-current={id === active.id ? "page" : undefined}>
              <Icon size={18} aria-hidden="true" /> {title}
              {id === active.id && <ChevronRight size={16} aria-hidden="true" />}
            </Link>
          ))}
        </nav>
        <select aria-label="Settings category" value={active.id} className={`ws-field ${styles.mobile}`}
          onChange={(event) => window.history.pushState(null, "", `/app/settings?section=${event.target.value}`)}>
          {categories.map(({ id, title }) => <option key={id} value={id}>{title}</option>)}
        </select>
        <section key={active.id} className={`ws-enter ${styles.section}`} aria-labelledby="category">
          <h2 className="ws-heading" id="category">{active.title}</h2>
          <Content />
        </section>
      </div>
    </>
  );
}

function Account() {
  const { data: { profile } } = useWorkspace();
  return (
    <>
      <div className={styles.row}>
        <div className={styles.identity}>
          <Avatar profile={profile} size={56} />
          <div>
            <strong>{profile.displayName}</strong>
            <p className="ws-muted">@{profile.username}</p>
          </div>
        </div>
        <Link className="ws-btn" href="/app/profile">Manage profile</Link>
      </div>
      <div className={styles.row}>
        <div>
          <h3>Email address</h3>
          <p className="ws-muted">No email linked</p>
        </div>
        <button className="ws-btn" disabled>Change email</button>
      </div>
      <div className={styles.row}>
        <div>
          <h3>Authentication provider</h3>
          <p className="ws-muted">No provider configured</p>
        </div>
        <button className="ws-btn" disabled>Change password</button>
      </div>
      <div className={styles.row}>
        <div>
          <h3>Account access</h3>
          <p className="ws-muted">Account changes and sign out require authentication. This preview uses a fictional profile.</p>
        </div>
        <div className={styles.actions}>
          <button className="ws-btn" disabled>Sign out</button>
          <button className="ws-btn" disabled>Delete account</button>
        </div>
      </div>
      <div className={styles.row}>
        <p className="ws-muted">Leaving the preview keeps your local edits.</p>
        <Link className="ws-btn" href="/">Exit preview</Link>
      </div>
    </>
  );
}
