import { readdir } from "node:fs/promises";
import { join } from "node:path";
import { headers } from "next/headers";
import { z } from "zod";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { signOut } from "@/features/auth/actions";
import { getUser } from "@/lib/supabase/user";
import { createClient } from "@/lib/supabase/server";
import { loadWorkspace } from "@/features/workspace/load";
import { WorkspaceShell } from "@/features/workspace/shell";
import "./workspace.css";

export const metadata = {
  title: { default: "Home | Dojo IQ", template: "%s | Dojo IQ" },
  robots: { index: false, follow: false },
};

export default async function WorkspaceLayout({ children }: { children: ReactNode }) {
  const user = await getUser();
  if (!user) redirect("/login");
  const client = await createClient();
  const data = await loadWorkspace(client, user.id).catch(() => undefined);
  if (data === undefined) {
    return (
      <main className="frame py-20">
        <h1 className="ws-heading">Couldn’t load your workspace</h1>
        <p className="my-4 text-secondary">Check your connection and reload the page.</p>
        <form action={signOut}><button className="ws-btn">Sign out</button></form>
      </main>
    );
  }
  if (!data) redirect("/onboarding");
  const analysisEnabled = process.env.NODE_ENV === "development" &&
    process.env.DOJO_ANALYSIS_ORIGIN === "https://" + (await headers()).get("host");
  if (process.env.NODE_ENV === "development" && process.env.LOCALAPPDATA) {
    // Only mark library rows returned by RLS, never expose the local folder list.
    const root = process.env.DOJO_ANALYSIS_HOME || join(process.env.LOCALAPPDATA, "DojoIQ", "analysis-v1");
    const local = new Set(await readdir(join(root, user.id)).catch(() => []));
    data.videos = data.videos.map((item) => local.has(item.id) ? { ...item, localAnalysis: true } : item);
    // A video may have been deleted on another device. Explicitly recheck
    // every missing id against RLS. The worker refuses to purge live drafts.
    if (analysisEnabled && process.env.DOJO_WORKER_TOKEN && process.env.DOJO_WORKER_PORT) {
      for (const item of data.videos) local.delete(item.id);
      for (const id of local) {
        if (!z.uuid().safeParse(id).success) continue;
        const check = await client.from("videos").select("id").eq("owner_id", user.id).eq("id", id).maybeSingle();
        if (check.error || check.data) continue;
        await fetch("http://127.0.0.1:" + process.env.DOJO_WORKER_PORT + "/" + id + "/purge", {
          method: "DELETE", redirect: "error", signal: AbortSignal.timeout(2500), headers: {
            authorization: "Bearer " + process.env.DOJO_WORKER_TOKEN,
            "x-owner": user.id, "x-library": "verified",
          },
        }).catch(() => undefined);
      }
    }
  }
  const account = { email: user.email ?? "", provider: user.app_metadata.provider ?? "email" };
  return (
    <WorkspaceShell analysisEnabled={analysisEnabled} key={user.id} initial={data} account={account} now={new Date().toISOString()}>
      {children}
    </WorkspaceShell>
  );
}
