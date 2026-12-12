import { evaluate } from "./algebra.js";

const min = -50;
const max = 50;
const step = 0.25;
const offsets = [0, 1, -1, 2, -2, 3, -3, 0.5, -0.5, 5, -5, 10, -10, 25, -25];

function residual(equation, point) {
  const lhs = evaluate(equation.lhs, point);
  const rhs = evaluate(equation.rhs, point);
  const difference = lhs - rhs;
  if (!Number.isFinite(difference)) return NaN;
  const rounding = 8 * Number.EPSILON * Math.max(Math.abs(lhs), Math.abs(rhs));
  return Math.abs(difference) <= rounding ? 0 : difference;
}

function proportional(pairs) {
  if (pairs.length === 0) return false;
  let previousScale = 0;
  let currentScale = 0;
  let reference = pairs[0];
  for (const pair of pairs) {
    const [previous, current] = pair;
    if (Math.abs(previous) > previousScale) {
      previousScale = Math.abs(previous);
      reference = pair;
    }
    currentScale = Math.max(currentScale, Math.abs(current));
  }
  if (previousScale === 0 || currentScale === 0) return previousScale === currentScale;
  if (reference[1] === 0) return false;
  const sign = Math.sign(reference[0]) * Math.sign(reference[1]);
  return pairs.every(([previous, current]) => {
    const a = previous / previousScale;
    const b = sign * current / currentScale;
    return Math.abs(a - b) <= 1e-9 * Math.max(Math.abs(a), Math.abs(b));
  });
}

function nearZero(value, nearby) {
  if (value === 0) return true;
  if (!Number.isFinite(value)) return false;
  const scale = Math.max(0, ...nearby.filter(Number.isFinite).map(Math.abs));
  return scale > 0 && Math.abs(value) <= 1e-7 * scale;
}

function nearbyCoordinates(position) {
  return [position - 0.001, position + 0.001];
}

function bisect(evaluateAt, left, right, leftValue, rightValue) {
  for (let index = 0; index < 60; index += 1) {
    const middle = (left + right) / 2;
    if (middle === left || middle === right) break;
    const value = evaluateAt(middle);
    if (!Number.isFinite(value)) return null;
    if (value === 0) return middle;
    if (Math.sign(value) === Math.sign(leftValue)) {
      left = middle;
      leftValue = value;
    } else {
      right = middle;
      rightValue = value;
    }
  }
  return Math.abs(leftValue) < Math.abs(rightValue) ? left : right;
}

function minimizeMagnitude(evaluateAt, left, right, best) {
  let bestMagnitude = Math.abs(evaluateAt(best));
  for (let index = 0; index < 65 && bestMagnitude > 0; index += 1) {
    const first = left + (right - left) / 3;
    const second = right - (right - left) / 3;
    if (first >= second) break;
    const a = Math.abs(evaluateAt(first));
    const b = Math.abs(evaluateAt(second));
    if (!Number.isFinite(a) || !Number.isFinite(b)) break;
    if (Math.min(a, b) < bestMagnitude) {
      best = a <= b ? first : second;
      bestMagnitude = Math.min(a, b);
    }
    if (a <= b) right = second;
    else left = first;
  }
  return best;
}

function* roots(evaluateAt) {
  const acceptable = candidate => candidate !== null &&
    nearZero(evaluateAt(candidate), nearbyCoordinates(candidate).map(evaluateAt));
  const values = [];
  for (let at = min; at <= max; at += step) {
    const value = evaluateAt(at);
    values.push(value);
    if (value === 0) yield at;
  }
  const last = values.length - 1;
  for (const [edge, neighbor] of [[0, 1], [last, last - 1]]) {
    // A repeated root just inside the range can make its endpoint the closest grid point.
    if (values[edge] !== 0 && Math.abs(values[edge]) < Math.abs(values[neighbor])) {
      const left = min + Math.min(edge, neighbor) * step;
      const right = left + step;
      const candidate = minimizeMagnitude(evaluateAt, left, right, min + edge * step);
      if (acceptable(candidate)) yield candidate;
    }
  }
  for (let index = 1; index < values.length; index += 1) {
    const at = min + index * step;
    const previous = values[index - 1];
    const current = values[index];
    if (!Number.isFinite(previous) || !Number.isFinite(current) || previous === 0 || current === 0) {
      continue;
    }

    let candidate = null;
    if (Math.sign(previous) !== Math.sign(current)) {
      candidate = bisect(evaluateAt, at - step, at, previous, current);
    } else {
      const next = values[index + 1];
      if (Number.isFinite(next) && Math.abs(current) <= Math.abs(previous) &&
          Math.abs(current) <= Math.abs(next) &&
          (Math.abs(current) < Math.abs(previous) || Math.abs(current) < Math.abs(next))) {
        candidate = minimizeMagnitude(evaluateAt, at - step, at + step, at);
      }
    }
    if (acceptable(candidate)) yield candidate;
  }
}

function* slices(variables) {
  for (const axis of variables) {
    const other = axis === "x" ? "y" : "x";
    for (const fixed of variables.length > 1 ? offsets : [0]) {
      yield at => ({ [axis]: at, [other]: fixed });
    }
  }
}

export function compareEquations(previous, current, samples) {
  const variables = ["x", "y"].filter(axis =>
    previous.variables.includes(axis) || current.variables.includes(axis));
  const previousAt = point => residual(previous, point);
  const currentAt = point => residual(current, point);
  const gained = [];
  const lost = [];

  function record(point, before, after, candidate = null) {
    function isSolution(evaluateAt, value) {
      if (value === 0) return true;
      if (!Number.isFinite(value) || variables.length === 0) return false;
      const nearby = variables.flatMap(axis => nearbyCoordinates(point[axis])
        .map(at => evaluateAt({ ...point, [axis]: at })));
      return nearZero(value, nearby);
    }

    const previousRoot = (before === 0 || candidate === "previous") &&
      !isSolution(currentAt, after);
    const currentRoot = (after === 0 || candidate === "current") &&
      !isSolution(previousAt, before);
    if (!previousRoot && !currentRoot) return;
    const witnesses = previousRoot ? lost : gained;
    if (witnesses.length) return;
    const witness = variables.length
      ? Object.fromEntries(variables.map(axis => [axis, point[axis]]))
      : { x: point.x };
    if ((previousRoot ? before : after) !== 0) witness.approximate = true;
    if (!Number.isFinite(before)) witness.undefinedIn = "previous";
    if (!Number.isFinite(after)) witness.undefinedIn = "current";
    witnesses.push(witness);
  }

  const pairs = [];
  let sampledDomainDifference = false;
  for (const point of samples) {
    const before = previousAt(point);
    const after = currentAt(point);
    if (Number.isFinite(before) && Number.isFinite(after)) pairs.push([before, after]);
    if (Number.isFinite(before) !== Number.isFinite(after)) sampledDomainDifference = true;
    record(point, before, after);
    if (lost.length && gained.length) break;
  }

  const scanResiduals = sampledDomainDifference || !proportional(pairs);
  const boundaries = [...previous.domainBoundaries, ...current.domainBoundaries];
  for (const pointAt of slices(variables)) {
    if (lost.length && gained.length) break;
    if (scanResiduals && !lost.length) {
      for (const at of roots(at => previousAt(pointAt(at)))) {
        const point = pointAt(at);
        record(point, previousAt(point), currentAt(point), "previous");
        if (lost.length) break;
      }
    }
    if (scanResiduals && !gained.length) {
      for (const at of roots(at => currentAt(pointAt(at)))) {
        const point = pointAt(at);
        record(point, previousAt(point), currentAt(point), "current");
        if (gained.length) break;
      }
    }

    // Even proportional residuals can hide an excluded point on a boundary.
    for (const boundary of boundaries) {
      if (lost.length && gained.length) break;
      for (const at of roots(at => evaluate(boundary, pointAt(at)))) {
        const point = pointAt(at);
        const before = previousAt(point);
        const after = currentAt(point);
        if (Number.isFinite(before) !== Number.isFinite(after)) {
          record(point, before, after);
        }
        if (lost.length && gained.length) break;
      }
    }
  }

  if (!lost.length && !gained.length) return null;
  const kind = [...gained, ...lost].some(witness => witness.undefinedIn)
    ? "not-an-equivalence"
    : "solutions-differ";
  return { kind, counterexample: { gained, lost } };
}
