import { useEffect, useState, type FormEvent } from "react";
import { Avatar } from "../avatar";
import { Dialog } from "../dialog";
import { useWorkspace } from "../provider";
import styles from "./profile.module.css";

const pictures = [
  { label: "Initials", avatar: null },
  { label: "Boxing glove", avatar: "/assets/preview-glove.svg" },
  { label: "Gi", avatar: "/assets/preview-gi.svg" },
];

export function ProfileEditor({ onClose }: { onClose: () => void }) {
  const { data: { profile }, update, profileDraft, setProfileDraft } = useWorkspace();
  const initial = {
    ...profile,
    additionalArts: profile.additionalArts.join(", "),
    years: profile.years?.toString() ?? "",
  };
  const draft = profileDraft ?? initial;
  const [discard, setDiscard] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const dirty = JSON.stringify(draft) !== JSON.stringify(initial);

  useEffect(() => {
    if (!dirty) return;
    function warn(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = true;
    }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  function finish() {
    setProfileDraft(undefined);
    onClose();
  }

  function cancel() {
    if (dirty) setDiscard(true);
    else finish();
  }

  function field(key: keyof typeof draft) {
    return {
      className: "ws-field",
      name: key,
      value: draft[key] ?? "",
      "aria-invalid": Boolean(errors[key]),
      "aria-describedby": errors[key] ? `error-${key}` : undefined,
      onChange: (event: FormEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
        setProfileDraft({ ...draft, [key]: event.currentTarget.value });
        if (errors[key]) setErrors({ ...errors, [key]: "" });
      },
    };
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const invalid: Record<string, string> = {};
    const displayName = draft.displayName.trim();
    const username = draft.username.trim().replace(/^@/, "");
    const martialArt = draft.martialArt.trim();
    const years = draft.years === "" ? null : Number(draft.years);
    const arts = draft.additionalArts.split(",").map((art) => art.trim()).filter(Boolean);
    const seen = new Set([martialArt.toLowerCase()]);
    const additionalArts = arts.filter((art) => {
      if (seen.has(art.toLowerCase())) return false;
      seen.add(art.toLowerCase());
      return true;
    });
    if (!displayName) invalid.displayName = "Enter a display name.";
    if (!/^[a-z\d_]{2,30}$/i.test(username)) {
      invalid.username = "Use 2–30 letters, numbers or underscores.";
    }
    if (years !== null && (!/^\d+$/.test(draft.years) || years > 100)) {
      invalid.years = "Enter a whole number from 0 to 100 or leave this blank.";
    }
    const first = Object.keys(invalid)[0];
    if (first) {
      setErrors(invalid);
      event.currentTarget.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
      return;
    }
    update({
      profile: {
        ...profile,
        displayName, username, years, martialArt, additionalArts,
        avatar: draft.avatar,
        experience: draft.experience,
        bio: draft.bio.trim(),
        gym: draft.gym.trim(),
        stance: draft.stance.trim(),
      },
    }, "Profile saved");
    finish();
  }

  function error(key: string) {
    return errors[key] && <span role="alert" id={`error-${key}`} className={styles.error}>{errors[key]}</span>;
  }

  return (
    <Dialog title="Edit Profile" sheet onClose={cancel}>
      <form className={styles.form} onSubmit={save} autoComplete="off" noValidate>
        <p className="ws-muted">Use fictional details in this local preview. Only display name and username are required.</p>
        <fieldset className={styles.pictures}>
          <legend>Profile picture</legend>
          {pictures.map(({ label, avatar }) => (
            <button type="button" key={label} title={label} aria-label={label}
              aria-pressed={draft.avatar === avatar}
              onClick={() => setProfileDraft({ ...draft, avatar })}>
              <Avatar profile={{ ...profile, displayName: draft.displayName.trim() || profile.displayName, avatar }} size={48} />
            </button>
          ))}
        </fieldset>
        <label>
          Display name
          <input {...field("displayName")} maxLength={60} required />
          {error("displayName")}
        </label>
        <label>
          Username
          <input {...field("username")} maxLength={31} autoCapitalize="none" spellCheck={false} required />
          {error("username")}
        </label>
        <label className={styles.full}>
          Short biography
          <textarea {...field("bio")} rows={3} maxLength={280} />
        </label>
        <label className={styles.full}>
          Primary martial art
          <input {...field("martialArt")} maxLength={60} />
        </label>
        <label className={styles.full}>
          Additional martial arts
          <input {...field("additionalArts")} maxLength={160} placeholder="Separate with commas" />
        </label>
        <label>
          Experience level
          <select {...field("experience")}>
            <option value="">Not set</option>
            {Array.from(new Set(["Beginner", "Intermediate", "Advanced", "Professional", profile.experience]))
              .filter(Boolean).map((level) => <option key={level}>{level}</option>)}
          </select>
        </label>
        <label>
          Years of experience
          <input {...field("years")} inputMode="numeric" maxLength={3} />
          {error("years")}
        </label>
        <label>
          Gym or club
          <input {...field("gym")} maxLength={80} />
        </label>
        <label>
          Preferred stance
          <input {...field("stance")} maxLength={50} />
        </label>
        <div className={styles.actions}>
          <button type="button" className="ws-btn" onClick={cancel}>Cancel</button>
          <button type="submit" className="ws-btn ws-primary">Save changes</button>
        </div>
      </form>
      {discard && (
        <Dialog title="Discard changes?" onClose={() => setDiscard(false)}>
          <p className="ws-muted">Your edits to this profile will be lost.</p>
          <div className={styles.actions}>
            <button className="ws-btn" data-autofocus onClick={() => setDiscard(false)}>Keep editing</button>
            <button className="ws-btn ws-primary" onClick={finish}>Discard changes</button>
          </div>
        </Dialog>
      )}
    </Dialog>
  );
}
