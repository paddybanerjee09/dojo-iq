const providers = [
  { id: "google", label: "Continue with Google", image: "/assets/google-g.png", enabled: process.env.SUPABASE_GOOGLE_ENABLED === "true" },
  { id: "apple", label: "Continue with Apple", image: "/assets/continue-apple.png", enabled: process.env.SUPABASE_APPLE_ENABLED === "true" },
] as const;

export const enabledProviders = providers.filter((provider) => provider.enabled);

// Never derive a confirmation or OAuth redirect from request headers.
export function callbackUrl() {
  const site = process.env.NEXT_PUBLIC_SITE_URL ||
    (process.env.NODE_ENV === "development" ? "https://localhost:3000" : "");
  if (!URL.canParse(site)) return null;
  const url = new URL(site);
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  if (url.protocol !== "https:" && !(local && url.protocol === "http:")) return null;
  if (url.username || url.password || url.pathname !== "/" || url.search || url.hash) return null;
  return new URL("/auth/callback", url).href;
}
