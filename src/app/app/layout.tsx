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
  const account = { email: user.email ?? "", provider: user.app_metadata.provider ?? "email" };
  return (
    <WorkspaceShell key={user.id} initial={data} account={account} now={new Date().toISOString()}>
      {children}
    </WorkspaceShell>
  );
}
