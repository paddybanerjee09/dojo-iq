"use client";

import { useActionState, useEffect, useRef, useState, useSyncExternalStore, type ChangeEvent } from "react";
import styles from "@/features/auth/auth.module.css";
import { experienceLevels } from "../profile/fields";
import { createProfile } from "./actions";

const subscribe = () => () => {};
const deviceTimezone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

export function OnboardingForm({ accountId }: { accountId: string }) {
  const form = useRef<HTMLFormElement>(null);
  const [draft, setDraft] = useState({
    displayName: "", username: "", martialArt: "", timezone: "",
    experience: "", years: "", gym: "", stance: "",
  });
  const zone = useSyncExternalStore(subscribe, deviceTimezone, () => "");
  const zones = new Set([zone || "UTC", "UTC", ...(zone ? Intl.supportedValuesOf("timeZone") : [])]);
  const [error, submit, pending] = useActionState(
    (_previous: unknown, values: FormData) => createProfile(accountId, values), null,
  );

  useEffect(() => {
    if (error?.field) form.current?.querySelector<HTMLElement>(`[name="${error.field}"]`)?.focus();
  }, [error]);

  function field(name: keyof typeof draft) {
    const invalid = error?.field === name;
    return {
      name,
      value: draft[name] || (name === "timezone" ? zone || "UTC" : ""),
      onChange: (event: ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
        setDraft({ ...draft, [name]: event.target.value }),
      "aria-invalid": invalid,
      "aria-describedby": invalid ? "setup-error" : undefined,
    };
  }

  return (
    <form action={submit} ref={form} className={styles.form}>
      <fieldset disabled={pending} className="grid min-w-0 gap-4">
        <label className={styles.field}>
          Display name
          <input {...field("displayName")} autoComplete="nickname" required maxLength={60} />
        </label>
        <label className={styles.field}>
          Username
          <input {...field("username")} autoCapitalize="none" autoComplete="username"
            spellCheck={false} required maxLength={31} />
          <span className="text-xs font-normal text-secondary">Use 2–30 letters, numbers or underscores.</span>
        </label>
        <label className={styles.field}>
          What martial art do you train in? (optional)
          <input {...field("martialArt")} maxLength={60} />
          <span className="text-xs font-normal text-secondary">We’ll suggest this when you upload a video.</span>
        </label>
        <label className={styles.field}>
          Time zone
          <select {...field("timezone")}>
            {Array.from(zones, (value) => <option key={value} value={value}>{value.replaceAll("_", " ")}</option>)}
          </select>
        </label>
        <details className="border-y border-border text-left text-sm">
          <summary className="min-h-11 cursor-pointer py-3 font-semibold hover:text-secondary">
            Training background (optional)
          </summary>
          <div className="grid gap-4 pb-4 sm:grid-cols-2">
            <label className={styles.field}>
              Experience level
              <select {...field("experience")}>
                <option value="">Not set</option>
                {experienceLevels.map((level) => <option key={level}>{level}</option>)}
              </select>
            </label>
            <label className={styles.field}>
              Years of experience
              <input {...field("years")} inputMode="numeric" maxLength={3} />
            </label>
            <label className={styles.field}>
              Gym or club
              <input {...field("gym")} maxLength={80} />
            </label>
            <label className={styles.field}>
              Preferred stance
              <input {...field("stance")} maxLength={50} />
            </label>
          </div>
        </details>
      </fieldset>
      {error && <p id="setup-error" role="alert" className="text-sm text-warning">{error.message}</p>}
      <button className={`action action-primary ${styles.submit}`} disabled={pending}>
        {pending ? "Saving profile…" : "Open my workspace"}
      </button>
    </form>
  );
}
