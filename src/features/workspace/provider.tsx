"use client";

import { Check, Info, Undo2, X } from "lucide-react";
import { usePathname, useSearchParams } from "next/navigation";
import { createContext, useContext, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { localDate } from "./dates";
import type { UserProfile, WorkspaceData } from "./model";
import { createClient } from "@/lib/supabase/client";
import { persist, SaveError } from "./persist";
import { uploadRecording, type Recording } from "./upload";

export type WorkspaceProps = {
  initial: WorkspaceData;
  analysisEnabled?: boolean;
  now: string;
  account: { email: string; provider: string };
};

type ProfileDraft = Omit<UserProfile, "years" | "additionalArts"> & { years: string; additionalArts: string };

type Workspace = {
  account: WorkspaceProps["account"];
  saving: boolean;
  error: string;
  data: WorkspaceData;
  analysisEnabled: boolean;
  timeline: string;
  profileDraft?: ProfileDraft;
  setProfileDraft: (draft?: ProfileDraft) => void;
  today: string;
  reducedMotion: boolean;
  update: (patch: Partial<WorkspaceData>, message?: string, undo?: boolean) => Promise<boolean>;
  notify: (message: string) => void;
  upload: (file: File, details: Recording) => Promise<boolean>;
};

const Context = createContext<Workspace | null>(null);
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

export function WorkspaceProvider({ children, initial, account, analysisEnabled = false, now: loadedAt }: WorkspaceProps & { children: ReactNode }) {
  const path = usePathname();
  const query = useSearchParams().toString();
  const [timeline, setTimeline] = useState("/app/timeline");
  const [profileDraft, setProfileDraft] = useState<ProfileDraft>();
  const href = path + (query ? "?" + query : "");
  if (path === "/app/timeline" && timeline !== href) setTimeline(href);
  const [now, setNow] = useState(() => new Date(loadedAt));
  const [data, setData] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const pending = useRef(false);
  const [notice, setNotice] = useState<{ message: string; undo?: Partial<WorkspaceData>; info?: boolean }>();
  const systemReduced = useSyncExternalStore(subscribe, () => matchMedia(motion).matches, () => false);
  const reducedMotion = systemReduced || data.preferences.reducedMotion;
  const today = localDate(now.toISOString(), data.preferences.timezone);

  useEffect(() => {
    const { auth } = createClient();
    const refresh = () => setNow(new Date());
    const verify = () => {
      if (document.visibilityState !== "visible") return;
      refresh();
      void auth.getUser().then(({ data: { user }, error }) => {
        if ((!error && user?.id !== initial.profile.id) || error?.name === "AuthSessionMissingError") {
          window.location.replace("/app");
        }
      });
    };
    const { data: { subscription } } = auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_OUT" || (session && session.user.id !== initial.profile.id)) {
        window.location.replace("/app");
      }
    });
    const timer = window.setInterval(refresh, 60000);
    document.addEventListener("visibilitychange", verify);
    return () => {
      subscription.unsubscribe();
      clearInterval(timer);
      document.removeEventListener("visibilitychange", verify);
    };
  }, [initial.profile.id]);
  useEffect(() => {
    if (!notice || notice.undo) return;
    const timer = setTimeout(() => setNotice(undefined), 4000);
    return () => clearTimeout(timer);
  }, [notice]);

  async function save(write: () => Promise<Partial<WorkspaceData>>, message?: string, undo?: boolean) {
    if (pending.current) return false;
    pending.current = true;
    setSaving(true);
    setError("");
    setNotice(undefined);
    try {
      const patch = await write();
      setData({ ...data, ...patch });
      const previous = undo ? {
        ...patch.folders && { folders: data.folders },
        ...patch.videos && { videos: data.videos },
      } : undefined;
      if (message) setNotice({ message, undo: previous });
      return true;
    } catch (cause) {
      setError(cause instanceof SaveError ? cause.message : "Couldn’t save. Check your connection and try again.");
      return false;
    } finally {
      pending.current = false;
      setSaving(false);
    }
  }

  const value: Workspace = {
    data, account, analysisEnabled, saving, error, reducedMotion, today, timeline, profileDraft, setProfileDraft,
    update: (patch, message, undo) => save(async () => {
      await persist(createClient(), data, patch);
      return patch;
    }, message, undo),
    notify: (message) => setNotice({ message, info: true }),
    upload: (file, details) => save(async () => {
      const record = await uploadRecording(createClient(), data.profile.id, file, details);
      return { videos: [record, ...data.videos] };
    }, "Video uploaded"),
  };

  return (
    <Context.Provider value={value}>
      <div className="workspace" data-density={data.preferences.density} data-reduce={reducedMotion}>
        {error && <div role="alert" className="ws-warning">
          {error}
          <button className="ws-btn" onClick={() => setError("")}>Dismiss</button>
        </div>}
        {children}
        {notice && <div role="status" className="ws-toast ws-enter">
          {notice.info || error ? <Info size={18} className="ws-muted" /> : <Check size={18} />}
          {notice.message}
          {notice.undo && <button className="ws-btn" onClick={() => value.update(notice.undo!, "Change undone")}>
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
