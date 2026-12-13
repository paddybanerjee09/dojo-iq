import { cache } from "react";
import { isSupabaseConfigured } from "./config";
import { createClient } from "./server";

// Revalidate the cookie with Auth once per request. Anonymous sessions cannot
// onboard or read the workspace, even if enabled elsewhere in the project.
export const getUser = cache(async () => {
  if (!isSupabaseConfigured()) return null;

  const client = await createClient();
  const { data: { user }, error } = await client.auth.getUser();
  return error || user?.is_anonymous ? null : user;
});
