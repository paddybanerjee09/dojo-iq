import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { duration, formatDate, localDate } from "../dates";
import { folderPath, type VideoRecord } from "../model";
import { useWorkspace } from "../provider";
import { timeFor } from "./history";
import styles from "./timeline.module.css";

export function VideoSummary({ video }: { video: VideoRecord }) {
  const { data: { folders, preferences } } = useWorkspace();
  return (
    <div className={styles.summary}>
      <strong>{video.name}</strong>
      <div>
        Training · {formatDate(video.trainingDate, preferences)} · {timeFor(video, "training", preferences)}
        {" · "}{duration(video.duration)}
      </div>
      <div>
        Submitted · {formatDate(localDate(video.submittedAt, preferences.timezone), preferences)}
        {" · "}{timeFor(video, "submission", preferences)}
      </div>
      <div>{folderPath(folders, video.folderId)}</div>
    </div>
  );
}

// Use the browser's top layer so scroll containers never clip the preview.
// Its contents are also available by selecting the item on touch or keyboard.
export function usePreview() {
  const [item, setItem] = useState<{ anchor: Element; content: ReactNode }>();
  const popup = useRef<HTMLDivElement>(null);
  const leave = useRef<number | undefined>(undefined);

  useLayoutEffect(() => {
    const node = popup.current;
    if (!node || !item) return;
    node.showPopover();
    const box = item.anchor.getBoundingClientRect();
    const x = Math.min(box.left, window.innerWidth - node.offsetWidth - 12);
    const above = box.top - node.offsetHeight - 6;
    node.style.left = Math.max(12, x) + "px";
    node.style.top = (above > 8 ? above : Math.min(
      box.bottom + 6, window.innerHeight - node.offsetHeight - 8,
    )) + "px";
    function hide(event: Event) {
      if (event.target !== node) setItem(undefined);
    }
    function escape(event: KeyboardEvent) {
      if (event.key === "Escape") setItem(undefined);
    }
    window.addEventListener("resize", hide);
    window.addEventListener("scroll", hide, true);
    window.addEventListener("keydown", escape);
    return () => {
      clearTimeout(leave.current);
      window.removeEventListener("resize", hide);
      window.removeEventListener("scroll", hide, true);
      window.removeEventListener("keydown", escape);
    };
  }, [item]);

  function hideSoon() {
    leave.current = window.setTimeout(() => setItem(undefined), 130);
  }

  function preview(content: () => ReactNode) {
    function show(anchor: Element) {
      clearTimeout(leave.current);
      setItem({ anchor, content: content() });
    }
    return {
      onMouseEnter: (event: React.MouseEvent) => show(event.currentTarget),
      onMouseLeave: hideSoon,
      onFocus: (event: React.FocusEvent) => {
        if (event.currentTarget.matches(":focus-visible")) show(event.currentTarget);
      },
      onBlur: () => setItem(undefined),
      onClickCapture: () => setItem(undefined),
    };
  }

  const overlay = item && (
    <div ref={popup} popover="manual" className={styles.preview} aria-hidden="true"
      onMouseEnter={() => clearTimeout(leave.current)} onMouseLeave={hideSoon}>
      {item.content}
    </div>
  );

  return { preview, overlay };
}
