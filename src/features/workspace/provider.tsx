"use client";

import { Check, Undo2, X } from "lucide-react";
import { createContext, useContext, useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { localDate } from "./dates";
import type { WorkspaceData } from "./model";
import { previewStore } from "./preview";
import { sampleWorkspace } from "./sample";

type Workspace = {
  data: WorkspaceData;
  today: string;
  reducedMotion: boolean;
  update: (patch: Partial<WorkspaceData>, message?: string, undo?: boolean) => void;
  notify: (message: string) => void;
  reset: (empty: boolean) => void;
};

const Context = createContext<Workspace | null>(null);
const store = previewStore(() => window.localStorage);
const motion = "(prefers-reduced-motion: reduce)";

export function useWorkspace() {
  const value = useContext(Context);
  if (!value) throw new Error("Missing workspace provider");
  return value;
}

function subscribe(listener: () => void) {
  const media = matchMedia(motion);
  media.addEventListener("change", listener);
  return () => media.removeEventListener("change", listener);
}

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const mounted = useSyncExternalStore(subscribe, () => true, () => false);
  if (process.env.NODE_ENV !== "development" || !mounted) return null;
  return <Preview>{children}</Preview>;
}

function Preview({ children }: { children: ReactNode }) {
  const [now, setNow] = useState(() => new Date());
  const [snapshot, setSnapshot] = useState(() => {
    try {
      return { data: store.load(now), error: "" };
    } catch {
      return { data: sampleWorkspace(now), error: "Couldn’t read this preview. Showing fresh samples. Reset to replace the saved copy." };
    }
  });
  const { data, error } = snapshot;
  const [notice, setNotice] = useState<{ message: string; undo?: WorkspaceData }>();
  const systemReduced = useSyncExternalStore(subscribe, () => matchMedia(motion).matches);
  const reducedMotion = systemReduced || data.preferences.reducedMotion;
  const today = localDate(now.toISOString(), data.preferences.timezone);

  useEffect(() => {
    const refresh = () => setNow(new Date());
    const timer = window.setInterval(refresh, 60000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);
  useEffect(() => {
    if (!notice || notice.undo) return;
    const timer = setTimeout(() => setNotice(undefined), 4000);
    return () => clearTimeout(timer);
  }, [notice]);

  function save(next: WorkspaceData, message?: string, undo?: boolean, replace = false) {
    let warning = error;
    if (!error || replace) {
      try {
        store.save(next);
        warning = "";
      } catch {
        warning = "Changes are in memory only. Allow local storage or free space, then retry.";
      }
    }
    setSnapshot({ data: next, error: warning });
    setNotice(message ? { message: warning ? "Updated for this visit" : message, undo: undo ? data : undefined } : undefined);
  }

  const value: Workspace = {
    data, reducedMotion, today,
    update: (patch, message, undo) => save({ ...data, ...patch }, message, undo),
    notify: (message) => setNotice({ message }),
    reset: (empty) => save(empty ? { ...data, folders: [], videos: [] } : sampleWorkspace(new Date()),
      empty ? "Training history cleared" : "Sample data restored", false, true),
  };

  return (
    <Context.Provider value={value}>
      <div className="workspace" data-density={data.preferences.density} data-reduce={reducedMotion}>
        {error && <div role="alert" className="ws-warning">
          {error}
          <button className="ws-btn" onClick={() => save(data, "Preview saved", false, true)}>
            {error.startsWith("Changes") ? "Retry" : "Replace saved copy"}
          </button>
        </div>}
        {children}
        {notice && <div role="status" className="ws-toast ws-enter">
          <Check size={18} />{notice.message}
          {notice.undo && <button className="ws-btn" onClick={() => save(notice.undo!, "Change undone")}>
            <Undo2 size={16} />Undo
          </button>}
          <button className="ws-icon" aria-label="Dismiss notification" onClick={() => setNotice(undefined)}>
            <X size={17} />
          </button>
        </div>}
      </div>
    </Context.Provider>
  );
}
