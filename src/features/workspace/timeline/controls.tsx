import { ChevronLeft, ChevronRight } from "lucide-react";
import type { ReactNode } from "react";
import styles from "./timeline.module.css";

export function PeriodControls({ period, previous, next, children }: {
  period: string;
  previous: () => void;
  next?: () => void;
  children?: ReactNode;
}) {
  return (
    <div className={styles.controls}>
      <button className="ws-icon" onClick={previous} aria-label={`Previous ${period}`}>
        <ChevronLeft size={19} aria-hidden="true" />
      </button>
      {children}
      <button className="ws-icon" disabled={!next} onClick={next} aria-label={`Next ${period}`}>
        <ChevronRight size={19} aria-hidden="true" />
      </button>
    </div>
  );
}
