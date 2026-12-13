import { Download, RotateCcw } from "lucide-react";
import { useState } from "react";
import { Dialog } from "../dialog";
import { useWorkspace } from "../provider";
import styles from "./settings.module.css";

export function Privacy() {
  const { data } = useWorkspace();
  const metadata = new Blob([JSON.stringify(data)], { type: "application/json" });

  function download() {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(metadata);
    link.download = "dojo-iq-preview.json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }

  return (
    <>
      <div className={styles.row}>
        <div>
          <h3>Training data privacy</h3>
          <p className="ws-muted">Only use sample data. Anyone with access to this browser profile can open the local preview. Sharing is unavailable.</p>
        </div>
      </div>
      <div className={styles.row}>
        <div>
          <h3>Storage usage</h3>
          <p className="ws-muted">The preview contains metadata only. Account storage is unavailable.</p>
        </div>
        <span>{(metadata.size / 1024).toFixed(1)} KiB of JSON</span>
      </div>
      <div className={styles.row}>
        <div>
          <h3>Data export</h3>
          <p className="ws-muted">Download your preview profile, preferences, folders and video records.</p>
        </div>
        <button className="ws-btn" onClick={download}>
          <Download size={16} aria-hidden="true" /> Export JSON
        </button>
      </div>
      <div className={styles.row}>
        <div>
          <h3>Account deletion</h3>
          <p className="ws-muted">The development preview has no connected account to delete.</p>
        </div>
        <button className="ws-btn" disabled>Delete account</button>
      </div>
    </>
  );
}

export function Development() {
  const { data: { videos, folders }, reset } = useWorkspace();
  const [action, setAction] = useState<"empty" | "reset" | null>(null);
  const empty = !videos.length && !folders.length;
  const clearing = action === "empty";

  return (
    <>
      <p className="ws-muted">
        {empty ? "This workspace is empty." : `This preview contains ${videos.length} video records and ${folders.length} folders.`}
      </p>
      <div className={styles.row}>
        <div>
          <h3>Empty workspace</h3>
          <p className="ws-muted">Remove all training history and folders. Keep the current profile and preferences.</p>
        </div>
        <button disabled={empty} className="ws-btn" onClick={() => setAction("empty")}>Use empty workspace</button>
      </div>
      <div className={styles.row}>
        <div>
          <h3>Populated workspace</h3>
          <p className="ws-muted">Restore sample sessions, folders, profile and default preferences.</p>
        </div>
        <button className="ws-btn" onClick={() => setAction("reset")}>
          <RotateCcw size={16} aria-hidden="true" /> Reset sample data
        </button>
      </div>
      {action && (
        <Dialog title={clearing ? "Empty workspace?" : "Reset sample data?"} onClose={() => setAction(null)}>
          <p className="ws-muted">
            {clearing
              ? "All folders and video records will be removed from this browser."
              : "This replaces your entire local workspace, including profile edits and preferences, with fresh sample data."}
          </p>
          <div className={styles.actions}>
            <button className="ws-btn" data-autofocus onClick={() => setAction(null)}>Cancel</button>
            <button className="ws-btn ws-primary" onClick={() => {
              reset(clearing);
              setAction(null);
            }}>{clearing ? "Empty workspace" : "Reset sample data"}</button>
          </div>
        </Dialog>
      )}
    </>
  );
}
