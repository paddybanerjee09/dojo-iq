import assert from "node:assert/strict";
import test from "node:test";
import { parseProfileFields } from "./fields.ts";

const input = {
  displayName: "  Athlete  ", username: " @TEST_1 ",
  martialArt: "", experience: "", years: "", gym: "", stance: "",
};

test("profile setup normalizes identity and leaves unanswered training details empty", () => {
  const { fields, errors } = parseProfileFields(input);
  assert.deepEqual(errors, {});
  assert.deepEqual(fields, { ...input, displayName: "Athlete", username: "test_1", years: null });
});

test("training details distinguish zero years of experience from an unanswered question", () => {
  const { fields, errors } = parseProfileFields({
    ...input, martialArt: "  Judo ", experience: "Beginner", years: "0",
  });
  assert.deepEqual(errors, {});
  assert.equal(fields.martialArt, "Judo");
  assert.equal(fields.years, 0);
});

test("profile setup and edits reject malformed identity and training details", () => {
  const { errors } = parseProfileFields({
    displayName: " ", username: "name with spaces", martialArt: "x".repeat(61), years: "1.5",
    gym: "x".repeat(81), experience: "unknown", stance: "x".repeat(51),
  });
  assert.deepEqual(Object.keys(errors).sort(), Object.keys(input).sort());
  for (const years of ["-1", "101", "1e2"]) {
    assert.ok(parseProfileFields({ ...input, years }).errors.years);
  }
});
