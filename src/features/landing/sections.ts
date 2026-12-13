export const sections = [
  { id: "home", label: "Home" },
  { id: "about", label: "About" },
  { id: "how-it-works", label: "How It Works" },
] as const;

export type SectionId = (typeof sections)[number]["id"];
