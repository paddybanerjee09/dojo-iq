import { Download } from "lucide-react";
import { useWorkspace } from "../provider";
import styles from "./settings.module.css";

export function Privacy() {
  const { data } = useWorkspace();

  function download() {
    const link = document.createElement("a");
    const metadata = new Blob([JSON.stringify(data)], { type: "application/json" });
    link.href = URL.createObjectURL(metadata);
    link.download = "dojo-iq-workspace.json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }

  return (
    <>
      <div className={styles.row}>
        <div>
          <h3>Training data privacy</h3>
          <p className="ws-muted">Your profile and training videos are private to your account.</p>
        </div>
      </div>
      <div className={styles.row}>
        <div>
          <h3>Data export</h3>
          <p className="ws-muted">Download your profile, preferences, folders and video details. The export excludes video files.</p>
        </div>
        <button className="ws-btn" onClick={download}>
          <Download size={16} aria-hidden="true" /> Export JSON
        </button>
      </div>
    </>
  );
}
