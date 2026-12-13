"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getUser } from "@/lib/supabase/user";
import { parseProfileFields } from "../profile/fields";
import { defaultPreferences, profileRow } from "../records";

export async function createProfile(accountId: string, form: FormData): Promise<{ field?: string; message: string }> {
  const user = await getUser();
  if (!user) redirect("/login");
  if (user.id !== accountId) redirect("/app");

  function read(key: string) {
    const value = form.get(key);
    return typeof value === "string" ? value : "";
  }

  const { fields, errors } = parseProfileFields({
    displayName: read("displayName"),
    username: read("username"),
    martialArt: read("martialArt"),
    experience: read("experience"),
    years: read("years"),
    gym: read("gym"),
    stance: read("stance"),
  });
  const field = Object.keys(errors)[0];
  if (field) return { field, message: errors[field] };
  const timezone = read("timezone");
  try {
    new Intl.DateTimeFormat("en", { timeZone: timezone });
  } catch {
    return { field: "timezone", message: "Choose a valid time zone." };
  }

  const supabase = await createClient();
  const profile = {
    ...fields, id: user.id, avatar: null, bio: "", additionalArts: [], memberSince: user.created_at.slice(0, 10),
  };
  const { error } = await supabase.from("profiles").insert(
    profileRow(profile, defaultPreferences(timezone, fields.martialArt)),
  );
  if (!error) redirect("/app");
  if (error.code === "23505") {
    // Another tab or an interrupted request may already have created this profile.
    const result = await supabase.from("profiles").select("id").eq("id", user.id).maybeSingle();
    if (result.data) redirect("/app");
    if (!result.error) return { field: "username", message: "That username is taken. Choose another." };
  }
  return { message: "We couldn’t save your profile. Please try again." };
}
