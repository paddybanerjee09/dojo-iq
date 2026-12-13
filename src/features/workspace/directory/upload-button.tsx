"use client";

import { useState, type FormEvent } from "react";
import { Upload } from "lucide-react";
import { Dialog } from "../dialog";
import { localTime } from "../dates";
import { useWorkspace } from "../provider";
import { fileIssue, formats } from "../upload";
import { readDetails, VideoFields } from "./dialogs";
import type { Parent } from "./library";
import { validateDetails } from "./operations";
import styles from "./directory.module.css";

export function UploadButton({ parent, onUploaded, secondary }: { parent: Parent; secondary?: boolean; onUploaded?: () => void }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button className={secondary ? "ws-btn text-primary" : "ws-btn ws-primary"} onClick={() => setOpen(true)}>
        <Upload size={18} />Upload Video
      </button>
      {open && <UploadForm parent={parent} close={() => setOpen(false)} done={() => {
        setOpen(false);
        onUploaded?.();
      }} />}
    </>
  );
}

function readDuration(file: File) {
  return new Promise<number>((resolve, reject) => {
    const media = document.createElement("video");
    const url = URL.createObjectURL(file);
    const finish = () => {
      clearTimeout(timeout);
      media.onloadedmetadata = media.onerror = media.ondurationchange = null;
      URL.revokeObjectURL(url);
      if (Number.isFinite(media.duration) && media.duration > 0 && media.videoWidth > 0) {
        resolve(Math.ceil(media.duration));
      } else {
        reject(new Error("Couldn’t read this video. Choose a file that plays in your browser."));
      }
    };
    const timeout = setTimeout(finish, 15000);
    media.preload = "metadata";
    media.onloadedmetadata = () => {
      // MediaRecorder WebM files may omit a duration header. Seeking past
      // the last frame lets the browser discover the finite duration.
      if (media.duration !== Infinity) return finish();
      media.ondurationchange = () => {
        if (Number.isFinite(media.duration)) finish();
      };
      media.currentTime = Number.MAX_SAFE_INTEGER;
    };
    media.onerror = finish;
    media.src = url;
  });
}

function UploadForm({ parent, close, done }: { parent: Parent; close: () => void; done: () => void }) {
  const { today, data: { preferences }, upload, saving, error: saveError } = useWorkspace();
  const [time] = useState(() => localTime(new Date().toISOString(), preferences.timezone));
  const [error, setError] = useState("");
  const [checking, setChecking] = useState(false);
  const busy = saving || checking;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = new FormData(event.currentTarget);
    const file = form.get("file");
    if (!(file instanceof File)) return;
    const issue = fileIssue(file);
    if (issue) return setError(issue);
    setError("");
    try {
      const details = validateDetails(readDetails(form), today);
      setChecking(true);
      const duration = await readDuration(file);
      const folderId = String(form.get("folder")) || null;
      if (await upload(file, { ...details, duration, folderId })) done();
    } catch (cause) {
      setError((cause as Error).message);
    } finally {
      setChecking(false);
    }
  }

  return (
    <Dialog title="Upload video" onClose={busy ? () => {} : close} sheet>
      <form onSubmit={submit} autoComplete="off">
        <fieldset className={`${styles.form} min-w-0`} disabled={busy}>
          <label>Video file
            <input data-autofocus className="ws-field file:mr-3 file:font-semibold" type="file" name="file"
              accept={formats.join(",")} required aria-describedby="upload-help" onChange={(event) => {
                const file = event.target.files?.[0];
                if (!file) return;
                setError(fileIssue(file));
                const name = event.target.form?.elements.namedItem("name") as HTMLInputElement;
                if (!name.value || name.value === name.dataset.filename) {
                  name.value = file.name.replace(/\.[^.]+$/, "").replace(/[\\/:*?"<>|]/g, " ").slice(0, 100);
                  name.dataset.filename = name.value;
                }
              }} />
            <span id="upload-help" className="ws-muted font-normal">Private · MP4, WebM or MOV · Up to 50 MiB</span>
          </label>
          <VideoFields video={{
            name: "", trainingDate: today, trainingTime: time, folderId: parent, tags: [], notes: "",
            martialArt: preferences.martialArt, trainingType: preferences.trainingType,
          }} />
          {(error || saveError) && <p role="alert" className={styles.error}>{error || saveError}</p>}
          <div className={styles.actions}>
            <button type="button" className="ws-btn" onClick={close}>Cancel</button>
            <button className="ws-btn ws-primary" aria-live="polite">
              {saving ? "Uploading…" : checking ? "Checking file…" : "Upload video"}
            </button>
          </div>
        </fieldset>
      </form>
    </Dialog>
  );
}
