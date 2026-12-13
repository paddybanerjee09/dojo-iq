import type { Anchor, Box, Config, Mode, Role } from "./contract";

export const modeNames = {
  shadowboxing: "Shadowboxing",
  bagwork: "Bagwork",
  padwork: "Padwork",
  sparring: "Sparring / Fighting",
} satisfies Record<Mode, string>;

export const roleNames = {
  you: "You", holder: "Pad holder", opponent: "Opponent", bag: "Bag", pad1: "Pad 1", pad2: "Pad 2",
} satisfies Record<Role, string>;

export function roles(mode: Mode): Role[] {
  switch (mode) {
    case "shadowboxing": return ["you"];
    case "bagwork": return ["you", "bag"];
    case "padwork": return ["you", "holder", "pad1", "pad2"];
    case "sparring": return ["you", "opponent"];
  }
}

export function missingRole({ mode, anchors }: Config) {
  return roles(mode).find((role) => role !== "pad2" && !anchors.some((a) => a.role === role));
}

export function profileStance(text: string): Config["stance"] {
  const value = text.trim().toLowerCase();
  return value === "orthodox" || value === "southpaw" || value === "switch" ? value : "unknown";
}

export type Point = [number, number];

// The hit area is the upright video rectangle, excluding the surrounding matte.
// Pointer events and getBoundingClientRect both use CSS pixels, including at zoom.
export function relativePoint(element: Pick<DOMRect, "left" | "top" | "width" | "height">,
  x: number, y: number): Point {
  return [Math.max(0, Math.min(1, (x - element.left) / element.width)),
    Math.max(0, Math.min(1, (y - element.top) / element.height))];
}

export function rectangle([x, y]: Point, [u, v]: Point): Box {
  return [Math.min(x, u), Math.min(y, v), Math.abs(x - u), Math.abs(y - v)];
}

export function overlap([x, y, w, h]: Box, [u, v, s, t]: Box) {
  const intersection = Math.max(0, Math.min(x + w, u + s) - Math.max(x, u))
    * Math.max(0, Math.min(y + h, v + t) - Math.max(y, v));
  return intersection / (w * h + s * t - intersection);
}

// Match the worker's tolerance for repeated display times and near-identical boxes.
export function atTime(a: Anchor, time: number) {
  return Math.abs(a.time - time) < .015;
}

export function setAnchor(anchors: Anchor[], next: Anchor) {
  return [...anchors.filter((a) => a.role !== next.role || !atTime(a, next.time)), next];
}

export function anchorProblem({ mode, anchors, start, end }: Config) {
  if (anchors.length > 32) return "Remove a selection before adding another. This clip can have up to 32.";
  for (const [index, a] of anchors.entries()) {
    const [x, y, w, h] = a.box;
    if (!roles(mode).includes(a.role)) return "Remove selections from another mode.";
    if (!(a.time >= start && a.time <= end)) return "Choose a frame inside the analysis range.";
    if (!(w >= .002 && h >= .002 && x >= 0 && y >= 0 && x + w <= 1.00001 && y + h <= 1.00001)) {
      return "Draw a larger box inside the video.";
    }
    if (anchors.slice(0, index).some((b) =>
      atTime(b, a.time) && (b.role === a.role || overlap(a.box, b.box) > .78))) {
      return "This selection is already in use. Choose another person or target.";
    }
  }
  return null;
}

export function selectionProblem(config: Config) {
  const role = missingRole(config);
  if (role) return role === "you" ? "Select yourself first." : "Select the " + roleNames[role].toLowerCase() + ".";
  return anchorProblem(config);
}

export function clock(seconds: number) {
  const hundredths = Math.round(seconds * 100);
  const remainder = (hundredths % 6000) / 100;
  return Math.floor(hundredths / 6000) + ":" + remainder.toFixed(2).padStart(5, "0");
}
