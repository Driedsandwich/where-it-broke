import { AlgebraSyntaxError, evaluate, parseLine } from "./algebra.js";
import { compareEquations } from "./equations.js";

const anchors = [2, 0, 1, -1, -2, 3, -3, 0.5, -0.5, 4, -4, 5, -5, 10, -10];

function samplePoints() {
  let state = 0x46574c;
  function next() {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return (state / 2 ** 32) * 40 - 20;
  }
  return [
    ...anchors.map((x, index) => ({ x, y: anchors[(index + 3) % anchors.length] })),
    ...Array.from({ length: 32 }, () => ({ x: next(), y: next() }))
  ];
}

const samples = samplePoints();

function compareValues(previous, current) {
  let skippedUndefined = 0;
  const includeY = previous.variables.includes("y") || current.variables.includes("y");
  for (const point of samples) {
    const prev = evaluate(previous.lhs, point);
    const curr = evaluate(current.lhs, point);
    if (!Number.isFinite(prev) || !Number.isFinite(curr)) {
      skippedUndefined += 1;
      continue;
    }
    if (Math.abs(prev - curr) > 1e-9 * Math.max(1, Math.abs(prev), Math.abs(curr))) {
      const coordinates = includeY ? point : { x: point.x };
      return { kind: "value-differs", counterexample: { ...coordinates, prev, curr, skippedUndefined } };
    }
  }
  return null;
}

function unreadable(line, position, message) {
  return { line, kind: "unreadable", position, message, counterexample: null };
}

function checkChain(work, compare) {
  let previous;
  const lines = work.split(/\r\n|\n|\r/);
  for (const [index, source] of lines.entries()) {
    if (source.trim() === "") continue;
    const line = index + 1;
    let current;
    try {
      current = parseLine(source);
    } catch (error) {
      if (!(error instanceof AlgebraSyntaxError)) throw error;
      return unreadable(line, error.position, error.message);
    }
    if (previous) {
      if (Boolean(previous.rhs) !== Boolean(current.rhs)) {
        const position = current.equalsPosition ?? source.search(/\S/u) + 1;
        return unreadable(line, position, "Use either expressions or equations throughout the chain.");
      }
      const issue = compare(previous, current);
      if (issue) return { line, ...issue };
    }
    previous = current;
  }
  return null;
}

export function explainV1(work) {
  return checkChain(work, compareValues);
}

export function explain(work) {
  return checkChain(work, (previous, current) => previous.rhs
    ? compareEquations(previous, current, samples)
    : compareValues(previous, current));
}
