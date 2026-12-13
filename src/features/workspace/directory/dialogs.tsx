import { useState, type FormEvent } from "react";
import Link from "next/link";
import { ArrowUpRight, FileVideo, FolderOpen, Pencil } from "lucide-react";
import { Dialog } from "../dialog";
import { duration, formatDate, formatTime, localDate, localTime } from "../dates";
import { folderPath, type Folder, type VideoRecord } from "../model";
import { useWorkspace } from "../provider";
import { Player } from "./player";
import { contents, type Parent } from "./library";
import { createFolder, editVideo, move, remove, type Metadata, type Selection } from "./operations";
import styles from "./directory.module.css";

export type Action = { type: "new"; parent: Parent }
  | { type: "move" | "delete"; selection: Selection };

export function count(value: number, unit: string) {
  return `${value} ${unit}${value === 1 ? "" : "s"}`;
}

function destinations(folders: Folder[], exclude = new Set<string>()) {
  return [{ id: "", path: "Directory /" }, ...folders
    .filter((folder) => !exclude.has(folder.id))
    .map(({ id }) => ({ id, path: folderPath(folders, id) }))
    .sort((a, b) => a.path.localeCompare(b.path))];
}

export function ManagementDialog({ action, close, done }: {
  action: Action;
  close: () => void;
  done: () => void;
}) {
  const { data, update, saving, error: saveError } = useWorkspace();
  const [error, setError] = useState("");
  const selection = action.type === "new" ? null : action.selection;
  const folder = Array.isArray(selection) ? null : selection;
  const children = folder && contents(data, folder.id);
  const source = Array.isArray(selection)
    ? selection.length === 1 ? selection[0].name : count(selection.length, "video")
    : selection?.name;
  const places = action.type === "move" ? destinations(data.folders, children?.ids)
    .filter(({ id }) => Array.isArray(action.selection)
      ? action.selection.some((video) => video.folderId !== (id || null))
      : action.selection.parentId !== (id || null)) : [];
  const unavailable = action.type === "move" && !places.length;
  const title = { new: "New Folder", move: "Move to folder", delete: "Confirm deletion" }[action.type];

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    const form = new FormData(event.currentTarget);
    try {
      if (action.type === "new") {
        const name = String(form.get("name")).trim();
        const patch = createFolder(data, { id: crypto.randomUUID(), parentId: action.parent, name });
        if (!await update(patch, `Created “${name}”`)) return;
      } else if (action.type === "move") {
        const target = String(form.get("destination")) || null;
        if (!await update(move(data, action.selection, target), `Moved to ${folderPath(data.folders, target)}`, true)) return;
      } else {
        if (!await update(remove(data, action.selection), `Deleted ${source}`)) return;
      }
      done();
    } catch (reason) {
      setError((reason as Error).message);
    }
  }

  return (
    <Dialog title={title} onClose={close}>
      <form className={styles.form} onSubmit={submit}>
        {action.type === "new" ? (
          <>
            <p className="ws-muted">Create in {folderPath(data.folders, action.parent)}</p>
            <label>Folder name
              <input className="ws-field" name="name" maxLength={100} autoComplete="off" required data-autofocus />
            </label>
          </>
        ) : action.type === "move" ? (
          <>
            <strong>{source}</strong>
            {unavailable ? <p>Create another folder first.</p> : (
              <label>Destination
                <select className="ws-field" name="destination">
                  {places.map(({ id, path }) => <option key={id} value={id}>{path}</option>)}
                </select>
              </label>
            )}
          </>
        ) : (
          <>
            <p>Permanently delete <strong>{source}</strong>? This can’t be undone.</p>
            <p className="ws-muted">
              {children && (children.ids.size > 1 || children.videos.length > 0)
                ? `This also deletes ${count(children.ids.size - 1, "subfolder")} and ${count(children.videos.length, "video")}. `
                : ""}
              {(!children || children.videos.length > 0) && "Deleted videos are removed from Timeline and activity totals."}
            </p>
          </>
        )}
        {(error || saveError) && <p role="alert" className={styles.error}>{error || saveError}</p>}
        <div className={styles.actions}>
          <button type="button" className="ws-btn" onClick={close}>Cancel</button>
          <button className="ws-btn ws-primary" disabled={saving || unavailable}>
            {{ new: "Create Folder", move: "Move", delete: "Delete" }[action.type]}
          </button>
        </div>
      </form>
    </Dialog>
  );
}

export function Thumbnail({ video }: { video: VideoRecord }) {
  return (
    <span className={styles.thumbnail} aria-hidden="true">
      <FileVideo size={32} strokeWidth={1.5} />
      <span>{duration(video.duration)}</span>
    </span>
  );
}

export function VideoFields({ video }: { video: Metadata & { folderId: Parent } }) {
  const { data, today } = useWorkspace();
  return (
    <>
      <label>Video name
        <input className="ws-field" name="name" defaultValue={video.name} maxLength={100} required />
      </label>
      <div className={styles.fields}>
        <label>Training date
          <input className="ws-field" type="date" min="1900-01-01" max={video.trainingDate > today ? video.trainingDate : today}
            name="trainingDate" defaultValue={video.trainingDate} required />
        </label>
        <label>Training time
          <input className="ws-field" type="time" name="trainingTime" defaultValue={video.trainingTime} required />
        </label>
        {(["martialArt", "trainingType"] as const).map((key) => (
          <label key={key}>{key === "martialArt" ? "Martial art" : "Training type"}
            <input className="ws-field" name={key} defaultValue={video[key]} maxLength={80} list={key} required />
            <datalist id={key}>
              {[...new Set([data.preferences[key], ...data.videos.map((item) => item[key])])]
                .filter(Boolean).map((item) => <option key={item} value={item} />)}
            </datalist>
          </label>
        ))}
      </div>
      <label>Folder
        <select className="ws-field" name="folder" defaultValue={video.folderId ?? ""}>
          {destinations(data.folders).map(({ id, path }) => <option key={id} value={id}>{path}</option>)}
        </select>
      </label>
      <label>Tags
        <input className="ws-field" name="tags" maxLength={500} defaultValue={video.tags.join(", ")} placeholder="Separate with commas" />
      </label>
      <label>Notes
        <textarea className="ws-field" name="notes" maxLength={2000} rows={3} defaultValue={video.notes} />
      </label>
    </>
  );
}

export function readDetails(form: FormData) {
  const value = (field: string) => String(form.get(field));
  return {
    name: value("name"), trainingDate: value("trainingDate"), trainingTime: value("trainingTime"),
    martialArt: value("martialArt"), trainingType: value("trainingType"),
    tags: value("tags").split(","), notes: value("notes"),
  };
}

function VideoEditor({ video, cancel, saved }: { video: VideoRecord; cancel: () => void; saved: () => void }) {
  const { data, update, today, saving, error: saveError } = useWorkspace();
  const [error, setError] = useState("");

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    const form = new FormData(event.currentTarget);
    try {
      const edited = editVideo(data, video.id, readDetails(form), today);
      const patch = move({ ...data, ...edited }, [video], String(form.get("folder")) || null);
      if (await update(patch, "Video details saved", true)) saved();
    } catch (reason) {
      setError((reason as Error).message);
    }
  }

  return (
    <form className={styles.form} onSubmit={save} autoComplete="off">
      <VideoFields video={video} />
      {(error || saveError) && <p role="alert" className={styles.error}>{error || saveError}</p>}
      <div className={styles.actions}>
        <button type="button" className="ws-btn" onClick={cancel}>Cancel</button>
        <button className="ws-btn ws-primary" disabled={saving}>Save changes</button>
      </div>
    </form>
  );
}

export function Inspector({ video, close, locate }: {
  video: VideoRecord; close: () => void; locate: () => void;
}) {
  const { data: { preferences: prefs, folders } } = useWorkspace();
  const [editing, setEditing] = useState(false);
  const [saved, setSaved] = useState(false);
  const submittedDate = localDate(video.submittedAt, prefs.timezone);
  const submittedTime = localTime(video.submittedAt, prefs.timezone);

  return (
    <Dialog title={editing ? "Edit video" : "Video details"} sheet onClose={editing ? () => setEditing(false) : close}>
      {editing ? (
        <VideoEditor video={video} cancel={() => setEditing(false)}
          saved={() => { setEditing(false); setSaved(true); }} />
      ) : (
        <div className={`${styles.info} ws-enter`}>
          <Player video={video} />
          {video.localAnalysis && <Link className="ws-btn ws-primary" href={"/app/analysis/" + video.id}>
            Open analysis
          </Link>}
          <h3 className="ws-heading">{video.name}</h3>
          <div className={styles.actions}>
            <button className="ws-btn" onClick={() => { setEditing(true); setSaved(false); }}>
              <Pencil size={16} /> Edit details
            </button>
            <Link className="ws-btn" href={`/app/timeline?date=${video.trainingDate}&video=${encodeURIComponent(video.id)}`}>
              View in Timeline <ArrowUpRight size={17} />
            </Link>
          </div>
          {saved && <p className="ws-enter" role="status">Video details saved.</p>}
          <dl>
            <div><dt>Training</dt><dd>{formatDate(video.trainingDate, prefs)} · {formatTime(video.trainingTime, prefs)}</dd></div>
            <div><dt>Submitted</dt><dd>{formatDate(submittedDate, prefs)} · {formatTime(submittedTime, prefs)}</dd></div>
            <div><dt>Duration</dt><dd>{duration(video.duration)}</dd></div>
            <div><dt>Martial art</dt><dd>{video.martialArt}</dd></div>
            <div><dt>Training type</dt><dd>{video.trainingType}</dd></div>
            <div><dt>Location</dt><dd>
              <button className={styles.locate} onClick={locate} title="Show in folder">
                <FolderOpen size={16} />{folderPath(folders, video.folderId)}
              </button>
            </dd></div>
            <div><dt>Tags</dt><dd>{video.tags.join(", ") || "None"}</dd></div>
            <div><dt>Notes</dt><dd>{video.notes || "None"}</dd></div>
          </dl>
        </div>
      )}
    </Dialog>
  );
}
