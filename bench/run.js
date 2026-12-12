import { writeFileSync } from "node:fs";
import * as checker from "../core/check.js";
import { cases } from "./cases.js";

const seed = 20261212;
let state = seed;
const ordered = [...cases];
for (let index = ordered.length - 1; index > 0; index -= 1) {
  state = (Math.imul(1664525, state) + 1013904223) >>> 0;
  const swap = Math.floor((state / 2 ** 32) * (index + 1));
  [ordered[index], ordered[swap]] = [ordered[swap], ordered[index]];
}

const totals = {
  wrong: cases.filter(entry => entry.cohort === "wrong").length,
  correct: cases.filter(entry => entry.cohort === "correct").length,
  unreadableControls: cases.filter(entry => entry.cohort === "unreadable").length,
  all: cases.length
};
const rate = (count, total) => ({ count, total, percent: `${((count / total) * 100).toFixed(2)}%` });

function measure(explain) {
  const missed = [];
  const falseFlags = [];
  const unreadableInputs = [];
  let hits = 0;
  let controlsAtExpectedLine = 0;
  for (const { id, line, text, cohort } of ordered) {
    const issue = explain(text);
    if (issue?.kind === "unreadable") unreadableInputs.push(id);
    if (cohort === "wrong") {
      if (issue && issue.kind !== "unreadable" && issue.line === line) {
        hits += 1;
      } else {
        missed.push({ id, expectedLine: line, actualLine: issue?.line ?? null, kind: issue?.kind ?? null });
      }
    } else if (cohort === "correct") {
      if (issue) falseFlags.push({ id, line: issue.line, kind: issue.kind });
    } else if (issue?.kind === "unreadable" && issue.line === line) {
      controlsAtExpectedLine += 1;
    }
  }
  return {
    hitRate: rate(hits, totals.wrong),
    falseFlagRate: rate(falseFlags.length, totals.correct),
    unreadableInputRate: rate(unreadableInputs.length, totals.all),
    unreadableSupportedRate: rate(
      unreadableInputs.length - cases.filter(entry =>
        entry.cohort === "unreadable" && unreadableInputs.includes(entry.id)).length,
      totals.wrong + totals.correct
    ),
    unreadableControlsAtExpectedLine: rate(controlsAtExpectedLine, totals.unreadableControls),
    missed,
    falseFlags,
    unreadableInputs
  };
}

const baselineOnly = process.argv.includes("--v1-only");
const v1 = measure(checker.explainV1);
if (baselineOnly) {
  console.log(JSON.stringify({ seed, cases: totals, v1 }, null, 2));
} else {
  const v2 = measure(checker.explain);
  const report = { seed, cases: totals, v1, v2 };
  const display = ({ count, total, percent }) => `${count}/${total} (${percent})`;
  const markdown = [
    "# Benchmark results",
    "",
    "Run from the directory containing this project's package.json.",
    "",
    "`node bench/run.js`",
    "",
    `Seed ${seed}. The ${totals.all} hand-written cases comprise ${totals.wrong} wrong derivations, ${totals.correct} correct derivations, and ${totals.unreadableControls} intentionally unreadable controls.`,
    "",
    "| Metric | v1 | v2 |",
    "| --- | ---: | ---: |",
    ...[
      ["First wrong line hit rate", "hitRate"],
      ["False flags on correct derivations", "falseFlagRate"],
      ["Unreadable-input rate across all cases", "unreadableInputRate"],
      ["Unreadable on supported input", "unreadableSupportedRate"],
      ["Unreadable controls flagged at expected line", "unreadableControlsAtExpectedLine"]
    ].map(([label, key]) => `| ${label} | ${display(v1[key])} | ${display(v2[key])} |`),
    ""
  ].join("\n");
  const json = JSON.stringify(report, null, 2) + "\n";
  writeFileSync(new URL("./RESULTS_v1_v2.json", import.meta.url), json);
  writeFileSync(new URL("./RESULTS.md", import.meta.url), markdown);
  console.log(markdown);
  console.log(json);
}
