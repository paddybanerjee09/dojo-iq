import { z } from "zod";

export const mode = z.enum(["shadowboxing", "bagwork", "padwork", "sparring"]);
export const role = z.enum(["you", "opponent", "holder", "bag", "pad1", "pad2"]);
const unit = z.number().min(0).max(1);
const seconds = z.number().min(0).max(601);
const stance = z.enum(["unknown", "orthodox", "southpaw", "switch"]);
export const box = z.tuple([unit, unit, unit, unit]);
export const anchor = z.strictObject({ role, time: seconds, box });
export const config = z.strictObject({
  mode, start: seconds, end: seconds, stance, discipline: z.string().max(80),
  anchors: z.array(anchor).min(1).max(32),
});
export const media = z.object({
  duration: seconds.positive(), width: z.int().positive(), height: z.int().positive(),
  fps: z.number().positive(), orientation: z.number(),
});
const vector = z.tuple([z.number(), z.number()]);
const track = z.object({
  box, points: z.array(z.tuple([z.number(), z.number(), z.number()])).max(160),
  usable: z.boolean(), flags: z.array(z.string()), visible: unit, flow: vector, trackId: z.string(),
  regionFlow: z.record(z.string(), vector).optional(),
});
export const frame = z.object({
  time: seconds, tracks: z.partialRecord(role, track), flags: z.array(z.string()), camera: vector,
});
const actor = z.enum(["you", "opponent"]);
export const choices = z.strictObject({
  family: z.enum(["punch", "kick", "defense", "other", "unknown"]),
  subtype: z.enum(["straight", "jab", "cross", "hook", "uppercut", "front_kick", "round_kick",
    "block", "parry", "slip", "roll", "pull", "step_away", "check", "other", "unknown"]),
  side: z.enum(["left", "right", "unknown"]), stance,
  recipient: role.nullable(),
  contact: z.enum(["likely_contact", "likely_miss", "unknown", "not_applicable"]),
  region: z.enum(["bag", "pad", "guard", "head", "torso", "leg", "other", "mixed", "unclear", "not_applicable"]),
  defenses: z.array(z.enum(["block", "parry", "slip", "roll", "pull", "step_away", "check",
    "none_observed", "unknown", "not_applicable"])).max(10),
  effect: z.enum(["guard_contact", "visible_separation", "contact_observed", "unknown", "not_applicable"]),
});
const reference = z.string().min(1).max(128);
export const edit = z.strictObject({
  op: z.enum(["add", "update", "remove", "confirm"]), id: reference, actor, peak: seconds,
  changes: choices.partial(),
});
const event = z.object({
  ...choices.shape, id: reference, actor, start: seconds, peak: seconds, end: seconds,
  evidence: z.array(z.string()), strength: z.enum(["limited", "moderate", "strong"]),
  metrics: z.record(z.string(), z.object({ value: z.number(), unit: z.string() })),
  review: z.enum(["pending", "confirmed", "corrected"]), reasons: z.array(z.string()),
  visibility: unit, provenance: z.string(),
});
const aggregate = z.object({
  id: reference, actor, label: z.string(), formula: z.string(),
  eligible: z.int().nonnegative(), excluded: z.int().nonnegative(), eventIds: z.array(reference),
  value: z.number().nullable(), unit: z.string(), limitations: z.array(z.string()),
});
const observation = z.strictObject({
  actor, eventId: reference, aggregateId: reference.nullable(),
  interpretation: z.string().max(360), review: z.string().max(240),
});
export const interpretation = z.strictObject({
  revision: z.int(), summary: z.string().max(360), findings: z.array(observation).max(3),
  limitations: z.array(z.string().max(240)).max(4),
});
export const report = z.object({
  version: z.literal(1), videoId: z.uuid(), revision: z.int().positive(), config, media,
  models: z.record(z.string(), z.unknown()), events: z.array(event), aggregates: z.array(aggregate),
  coverage: z.array(z.object({ role, usable: seconds, total: seconds })),
  gaps: z.array(z.object({ role, start: seconds, end: seconds, reasons: z.array(z.string()) })),
  corrections: z.array(edit),
});
export const job = z.object({
  id: z.uuid(), mode, media: media.nullable(), stage: z.enum(["preparing", "draft", "queued", "decoding",
    "tracking", "measuring", "classifying", "needs_review", "cv_ready", "interpreting", "completed", "failed", "cancelled"]),
  message: z.string(), processed: z.number(), total: z.number(), report: report.nullable(),
  ai: z.enum(["off", "pending", "ready", "stale", "failed"]), aiMessage: z.string(),
  interpretation: interpretation.nullable(),
});
export const submitBody = z.strictObject({
  config, details: z.strictObject({
    name: z.string().trim().min(1).max(100), trainingDate: z.iso.date(), trainingTime: z.string(), folderId: z.uuid().nullable(),
  }),
});
export const reprocess = z.strictObject({ revision: z.int().positive(), config });
export const correct = z.strictObject({ revision: z.int().positive(), edit });
export const optIn = z.strictObject({ revision: z.int().positive(), consent: z.literal(true), images: z.boolean() });

export type Mode = z.infer<typeof mode>;
export type Role = z.infer<typeof role>;
export type Box = z.infer<typeof box>;
export type Anchor = z.infer<typeof anchor>;
export type Config = z.infer<typeof config>;
export type Media = z.infer<typeof media>;
export type Frame = z.infer<typeof frame>;
export type Edit = z.infer<typeof edit>;
export type Observation = z.infer<typeof event>;
export type Report = z.infer<typeof report>;
export type Job = z.infer<typeof job>;
