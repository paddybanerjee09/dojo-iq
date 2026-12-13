import { redirect } from "next/navigation";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const code = new URL(request.url).searchParams.get("code");
  if (code && isSupabaseConfigured()) {
    const { auth } = await createClient();
    const { error } = await auth.exchangeCodeForSession(code);
    if (!error) redirect("/app");
  }
  redirect("/login?error=callback");
}
