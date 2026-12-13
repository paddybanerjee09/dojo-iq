export const providers = [
  { id: "google", label: "Continue with Google", image: "/assets/google-g.png" },
  { id: "apple", label: "Continue with Apple", image: "/assets/continue-apple.png" },
] as const;

export type ProviderState =
  | { status: "unavailable" }
  | { status: "loading"; provider: (typeof providers)[number]["id"] }
  | { status: "error"; message: string };
