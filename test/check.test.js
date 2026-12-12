import assert from "node:assert/strict";
import test from "node:test";
import { evaluate, parseLine } from "../core/algebra.js";
import { explain, explainV1 } from "../core/check.js";
import { samples } from "../samples.js";

test("parses decimal coefficients and all three implicit multiplication forms", () => {
  const { lhs } = parseLine(".5x + 3(y+1) + (x+1)(x-2)");
  assert.equal(evaluate(lhs, { x: 4, y: 2 }), 21);
});

test("handles unary minus, right-associative powers, and negative exponents", () => {
  assert.equal(evaluate(parseLine("-2^2 + 2^3^2 + 2^-2").lhs, {}), 508.25);
});

test("reports only the first broken line of the six-line demo", () => {
  assert.deepEqual(explain(samples[0].work), {
    line: 3,
    kind: "value-differs",
    counterexample: { x: 2, prev: 7, curr: 13, skippedUndefined: 0 }
  });
});

test("checking the six-line demo after repairing line three finds no issue", () => {
  const work = samples[0].work.split("\n");
  work[2] = "2x + 3x - 3";
  assert.equal(explain(work.join("\n")), null);
});

test("skips undefined substitutions and records how many came before the witness", () => {
  assert.deepEqual(explain("1/(x-2)\n1/(x-2)+1"), {
    line: 2,
    kind: "value-differs",
    counterexample: { x: 0, prev: -0.5, curr: 0.5, skippedUndefined: 1 }
  });
});

test("supports y in expression comparisons", () => {
  assert.equal(explain("2(x+y)\n2x+2y"), null);
  assert.deepEqual(explain("x+y\nx-y")?.counterexample,
    { x: 2, y: -1, prev: 1, curr: 3, skippedUndefined: 0 });
});

test("keeps physical line and character positions with blank lines and CRLF", () => {
  assert.deepEqual(explain("x+x\r\n\r\n2x\r\n  2z"), {
    line: 4,
    kind: "unreadable",
    position: 4,
    message: 'Unexpected character "z".',
    counterexample: null
  });
});

test("gives a position for a missing parenthesis and an extra equals sign", () => {
  assert.equal(explain("x\n2(x+1")?.position, 6);
  assert.equal(explain("x = y = 1")?.position, 7);
});

test("rejects mixed chains and stops before later parse errors", () => {
  assert.equal(explain("x+1\nx=3")?.position, 2);
  assert.equal(explain("x\nx+1\nz")?.kind, "value-differs");
});

test("v1 flags valid equation rearrangements while v2 accepts them", () => {
  assert.equal(explainV1(samples[3].work)?.line, 2);
  assert.equal(explain(samples[3].work), null);
  assert.equal(explain("2x+2y=6\n3=-(-x-y)\ny=3-x"), null);
});

test("v2 catches a changed right side even though the left side is unchanged", () => {
  const work = "2x=4\n2x=10";
  assert.equal(explainV1(work), null);
  assert.deepEqual(explain(work)?.counterexample, { gained: [{ x: 5 }], lost: [{ x: 2 }] });
});

test("dividing by x can drop the solution x = 0", () => {
  assert.deepEqual(explain(samples[1].work), {
    line: 3,
    kind: "solutions-differ",
    counterexample: { gained: [], lost: [{ x: 0 }] }
  });
});

test("squaring can introduce a second solution", () => {
  assert.deepEqual(explain(samples[2].work)?.counterexample, { gained: [{ x: -5 }], lost: [] });
});

test("checks denominator zeros even with proportional residuals on the shared domain", () => {
  assert.deepEqual(explain("(x-.37)/(x-.37)=1\n1=1"), {
    line: 2,
    kind: "not-an-equivalence",
    counterexample: { gained: [{ x: 0.37, undefinedIn: "previous" }], lost: [] }
  });
});

test("compares solution sets with nonlinear, nonproportional residuals", () => {
  assert.equal(explain("(x-.37)^2=0\nx=.37"), null);
  assert.equal(explain("x^2+1=0\nx^2+2=0"), null);
  assert.equal(explain("1/(x-.37)=0\n1=0"), null);
});

test("finds repeated roots just inside both ends of the search range", () => {
  for (const root of [-49.99, 49.99]) {
    const witness = explain(`(x-(${root}))^2=0\n1=0`)?.counterexample.lost[0];
    assert.ok(witness && Math.abs(witness.x - root) < 1e-7);
  }
});

test("labels a numerically refined irrational root as approximate", () => {
  const { counterexample } = explain("y^2=2\ny=1");
  assert.deepEqual(counterexample.gained, [{ y: 1 }]);
  assert.equal(counterexample.lost[0].approximate, true);
  assert.ok(Math.abs(counterexample.lost[0].y ** 2 - 2) < 1e-9);
});

test("checks x and y together using numerical slices", () => {
  const { counterexample } = explain("x^2+y^2=1\nx^2+y^2=4");
  for (const [point, squaredRadius] of [[counterexample.lost[0], 1], [counterexample.gained[0], 4]]) {
    assert.equal(point.x ** 2 + point.y ** 2, squaredRadius);
  }
});

test("reports no issue when there are no two readable steps to compare", () => {
  assert.equal(explain(""), null);
  assert.equal(explain("x+3"), null);
});
