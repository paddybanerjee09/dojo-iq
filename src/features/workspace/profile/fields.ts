import type { UserProfile } from "../model.ts";

export const experienceLevels = ["Beginner", "Intermediate", "Advanced", "Professional"];

type Fields = Pick<UserProfile, "displayName" | "username" | "martialArt" | "experience" | "gym" | "stance"> & {
  years: string;
};

export function parseProfileFields(input: Fields) {
  const displayName = input.displayName.trim();
  const username = input.username.trim().replace(/^@/, "").toLowerCase();
  const martialArt = input.martialArt.trim();
  const experience = input.experience;
  const years = input.years === "" ? null : Number(input.years);
  const gym = input.gym.trim();
  const stance = input.stance.trim();
  const errors: Record<string, string> = {};

  if (!displayName || displayName.length > 60) errors.displayName = "Enter a display name of up to 60 characters.";
  if (!/^[a-z0-9_]{2,30}$/.test(username)) errors.username = "Use 2–30 letters, numbers or underscores.";
  if (martialArt.length > 60) errors.martialArt = "Use up to 60 characters for your martial art.";
  if (experience && !experienceLevels.includes(experience)) errors.experience = "Choose an experience level or leave it blank.";
  if (years !== null && (!/^\d{1,3}$/.test(input.years) || years > 100)) {
    errors.years = "Enter a whole number from 0 to 100 or leave this blank.";
  }
  if (gym.length > 80) errors.gym = "Use up to 80 characters for your gym or club.";
  if (stance.length > 50) errors.stance = "Use up to 50 characters for your stance.";

  return { fields: { displayName, username, martialArt, experience, years, gym, stance }, errors };
}
