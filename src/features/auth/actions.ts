"use server";

import { redirect } from "next/navigation";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import { callbackUrl, enabledProviders } from "./providers";

export type AuthState = { error: string } | { confirm: true } | null;

export async function authenticate(
  mode: "login" | "signup",
  _previous: AuthState,
  form: FormData,
): Promise<AuthState> {
  if (!isSupabaseConfigured()) return { error: "Account access is unavailable." };
  const { auth } = await createClient();
  const redirectTo = callbackUrl();
  const provider = form.get("provider");

  if (provider !== null) {
    const option = enabledProviders.find(({ id }) => id === provider);
    if (!option || !redirectTo) return { error: "Choose another sign-in method." };
    const { data, error } = await auth.signInWithOAuth({
      provider: option.id,
      options: { redirectTo },
    });
    if (error || !data.url) return { error: "Couldn’t connect. Try again or use email." };
    redirect(data.url);
  }

  const address = form.get("email");
  const password = form.get("password");
  const email = typeof address === "string" ? address.trim() : "";
  if (!email || email.length > 254 || typeof password !== "string" || !password) {
    return { error: "Enter an email address and password." };
  }

  if (mode === "signup") {
    if (!redirectTo) return { error: "Registration is unavailable." };
    if (password.length < 8) return { error: "Use at least 8 characters for your password." };

    const { data, error } = await auth.signUp({
      email, password, options: { emailRedirectTo: redirectTo },
    });
    if (error?.code === "weak_password") return { error: "Choose a stronger password and try again." };
    if (error?.status === 429) return { error: "Too many requests. Wait a few minutes and try again." };
    if (error) return { error: "Couldn’t create an account. Check your email address or try logging in." };
    if (!data.session) return { confirm: true };
  } else {
    const { error } = await auth.signInWithPassword({ email, password });
    if (error?.code === "email_not_confirmed") return { error: "Confirm your email before logging in." };
    if (error?.status === 429) return { error: "Too many attempts. Wait a few minutes and try again." };
    if (error) return { error: "Couldn’t log in. Check your email and password and try again." };
  }

  redirect("/app");
}

export async function signOut() {
  if (isSupabaseConfigured()) {
    const { auth } = await createClient();
    await auth.signOut({ scope: "local" });
  }
  redirect("/");
}
