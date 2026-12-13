import assert from "node:assert/strict";
import test from "node:test";
import { anchorProblem, clock, modeNames, profileStance, rectangle, relativePoint, roles,
  selectionProblem, setAnchor } from "./selection.ts";

const athlete = { role: "you", time: 2.81, box: [.1, .2, .3, .75] };
const opponent = { role: "opponent", time: 2.81, box: [.5, .2, .3, .75] };
const config = { mode: "sparring", start: .55, end: 5.7, anchors: [athlete, opponent] };

test("the four choices require their own roles, with a second pad optional", () => {
  assert.deepEqual(Object.keys(modeNames), ["shadowboxing", "bagwork", "padwork", "sparring"]);
  assert.deepEqual(roles("shadowboxing"), ["you"]);
  assert.deepEqual(roles("bagwork"), ["you", "bag"]);
  assert.deepEqual(roles("padwork"), ["you", "holder", "pad1", "pad2"]);
  assert.deepEqual(roles("sparring"), ["you", "opponent"]);
  for (const mode of Object.keys(modeNames)) {
    const anchors = [];
    for (const [index, role] of roles(mode).entries()) {
      assert.equal(!!selectionProblem({ ...config, mode, anchors }), role !== "pad2");
      anchors.push({ role, time: 1 + index, box: [.1, .2, .2, .3] });
    }
    assert.equal(selectionProblem({ ...config, mode, anchors }), null);
  }
  assert.match(selectionProblem({ ...config, mode: "shadowboxing" }), /another mode/);
  assert.equal(profileStance("Southpaw "), "southpaw");
  assert.equal(profileStance("Switch"), "switch");
  assert.equal(profileStance("Other"), "unknown");
});

test("a redraw replaces only the same role at that time, preserving later corrections", () => {
  const later = { ...athlete, time: 4.2 };
  const redraw = { ...athlete, time: 2.8099, box: [.15, .1, .3, .7] };
  const updated = setAnchor([...config.anchors, later], redraw);
  assert.deepEqual(updated, [opponent, later, redraw]);
  assert.equal(selectionProblem({ ...config, anchors: updated }), null);
  assert.deepEqual(config.anchors, [athlete, opponent]);
  assert.equal(clock(59.999), "1:00.00");
  assert.equal(clock(103.258), "1:43.26");
});

test("block duplicate roles or people, malformed regions and out-of-range times", () => {
  const problem = (patch) => anchorProblem({ ...config, anchors: [athlete, { ...opponent, ...patch }] });
  assert.match(problem({ role: "you" }), /already/);
  assert.match(problem({ box: [.11, .2, .3, .75] }), /already/);
  assert.match(problem({ time: .54 }), /range/);
  assert.match(problem({ time: 5.8 }), /range/);
  for (const box of [[0, .1, 0, 1], [-.1, .1, .2, .3], [.9, .9, .2, .2], [NaN, 0, 0, 0]]) {
    assert.match(problem({ box }), /box/);
  }
  const anchors = Array.from({ length: 33 }, (_, i) => ({ ...athlete, time: 1 + i * .1 }));
  assert.match(anchorProblem({ ...config, anchors }), /32/);
});

test("normalize reverse drags from the visible upright rectangle at different display sizes", () => {
  for (const [width, height] of [[1080, 1920], [320, 180], [640, 360]]) {
    const rect = { left: 80, top: 40, width, height };
    const from = relativePoint(rect, 80 + width * .75, 40 + height * .5);
    const to = relativePoint(rect, 80 + width * .25, 40 + height * .25);
    assert.deepEqual(rectangle(from, to), [.25, .25, .5, .25]);
    assert.deepEqual(relativePoint(rect, 0, 2000), [0, 1]);
  }
});
