import { useEffect, useState } from "react";
import { Play } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { VideoRecord } from "../model";
import { bucket, objectKey } from "../persist";
import { useWorkspace } from "../provider";
import styles from "./directory.module.css";

export function Player({ video }: { video: VideoRecord }) {
  const { data: { profile } } = useWorkspace();
  const [requested, setRequested] = useState(false);
  const [url, setUrl] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!requested) return;
    let closed = false;
    let source = "";
    const storage = createClient().storage.from(bucket);
    void storage.download(objectKey(profile.id, video.id)).then(({ data }) => {
      if (closed) return;
      if (!data) {
        setError("Couldn’t load the video. Check your connection and try again.");
        setRequested(false);
        return;
      }
      source = URL.createObjectURL(data);
      setUrl(source);
    });
    return () => {
      closed = true;
      if (source) URL.revokeObjectURL(source);
    };
  }, [requested, profile.id, video.id]);

  return (
    <div>
      {url ? (
        <video className="w-full max-h-[50dvh] bg-black" src={url} controls playsInline
          aria-label={video.name} onError={() => setError("This browser can’t play this video format.")} />
      ) : (
        <button className="ws-btn" disabled={requested} onClick={() => { setError(""); setRequested(true); }}>
          <Play size={17} />{requested ? "Loading video…" : "Load video"}
        </button>
      )}
      {error && <p className={styles.error} role="alert">{error}</p>}
    </div>
  );
}
