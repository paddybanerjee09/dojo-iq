import { formatDate } from "../dates";
import type { UserPreferences } from "../model";
import { useWorkspace } from "../provider";
import styles from "./settings.module.css";

function Choice<Key extends Exclude<keyof UserPreferences, "reducedMotion">>({
  name, label, hint, options,
}: {
  name: Key;
  label: string;
  hint?: string;
  options: [UserPreferences[Key], string][];
}) {
  const { data: { preferences }, update } = useWorkspace();
  return (
    <div className={styles.row}>
      <div>
        <label htmlFor={name}>{label}</label>
        {hint && <p id={`${name}-hint`} className="ws-muted">{hint}</p>}
      </div>
      <select id={name} className="ws-field" value={preferences[name]}
        aria-describedby={hint ? `${name}-hint` : undefined}
        onChange={(event) => {
          const [value] = options[event.target.selectedIndex];
          update({ preferences: { ...preferences, [name]: value } }, "Preferences saved");
        }}>
        {options.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
      </select>
    </div>
  );
}

export function Appearance() {
  const { data: { preferences }, today, update } = useWorkspace();
  return (
    <>
      <Choice name="density" label="Application density"
        options={[["comfortable", "Comfortable"], ["compact", "Compact"]]} />
      <Choice name="directoryView" label="Default Directory view"
        options={[["grid", "Grid"], ["list", "List"]]} />
      <label className={styles.row} htmlFor="reducedMotion">
        <span>
          <strong id="motion-label">Reduced motion</strong>
          <span className="ws-muted block mt-1" id="motion-hint">Your device’s reduced motion setting also applies.</span>
        </span>
        <input id="reducedMotion" type="checkbox" aria-labelledby="motion-label" aria-describedby="motion-hint"
          checked={preferences.reducedMotion}
          onChange={(event) => update({
            preferences: { ...preferences, reducedMotion: event.target.checked },
          }, "Preferences saved")} />
      </label>
      <Choice name="weekStart" label="Calendar week start"
        options={[[1, "Monday"], [0, "Sunday"]]} />
      <Choice name="dateFormat" label="Date format"
        options={[
          ["short", formatDate(today, { dateFormat: "short" })],
          ["day-first", formatDate(today, { dateFormat: "day-first" })],
          ["iso", today],
        ]} />
      <Choice name="timeFormat" label="Time format"
        options={[["24", "24-hour"], ["12", "12-hour"]]} />
    </>
  );
}

function options(values: string[]): [string, string][] {
  return Array.from(new Set(values.filter(Boolean))).sort().map((value) => [value, value]);
}

export function Training() {
  const { data: { profile, videos, preferences } } = useWorkspace();
  const arts = options([
    preferences.martialArt, profile.martialArt, ...profile.additionalArts,
    ...videos.map((video) => video.martialArt), "Boxing", "Muay Thai", "Judo", "Karate", "MMA",
  ]);
  const types = options([
    preferences.trainingType, ...videos.map((video) => video.trainingType),
    "Heavy bag", "Pad work", "Sparring", "Technical drills", "Footwork", "Shadowboxing",
  ]);
  const zones = options(["UTC", preferences.timezone, ...Intl.supportedValuesOf("timeZone")]);

  return (
    <>
      <p className="ws-muted">Directory suggests your training defaults first when you edit video details.</p>
      <Choice name="martialArt" label="Default martial art" options={arts} />
      <Choice name="trainingType" label="Default training type" options={types} />
      <Choice name="measurement" label="Measurement system"
        hint="Saved for future measurements."
        options={[["metric", "Metric"], ["imperial", "Imperial"]]} />
      <Choice name="timezone" label="Timezone"
        hint="Sets today, submission dates and streaks. Training dates stay as logged."
        options={zones} />
      <Choice name="timelineRange" label="Default Timeline date range"
        hint="Applies to both submission charts."
        options={[["7d", "7 days"], ["30d", "30 days"], ["90d", "90 days"], ["1y", "1 year"], ["all", "All time"]]} />
    </>
  );
}
