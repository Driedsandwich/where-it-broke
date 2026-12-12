import { explain } from "./core/check.js";
import { samples } from "./samples.js";

const byId = id => document.getElementById(id);
const form = byId("checker");
const sampleButtons = form.querySelectorAll("[data-sample]");
const check = byId("check");
const work = byId("work");
const numbers = byId("line-numbers");
const highlight = byId("line-highlight");
const ladder = byId("steps");
const caption = byId("ladder-caption");
const firstLineIssue = byId("first-line-issue");
const announcement = byId("announcement");
const sampleWorking = [
  work.defaultValue,
  samples[1].work,
  samples[2].work,
  samples[3].work.split("\n").slice(0, 2).join("\n")
];
const stopped = "Checking stopped here. Edit and check again.";

let checked = false;

function node(tag, classes = "", content = "") {
  const element = document.createElement(tag);
  element.className = classes;
  element.textContent = content;
  return element;
}

function announce(message) {
  announcement.textContent = message;
}

function displayNumber(value) {
  return String(value).replaceAll("-", "−");
}

function coordinates(point) {
  return ["x", "y"].filter(axis => axis in point).map(axis => {
    const value = point.approximate ? Number(point[axis].toPrecision(12)) : point[axis];
    return `${axis} ${point.approximate ? "≈" : "="} ${displayNumber(value)}`;
  }).join(", ");
}

function editLine(line) {
  const lines = work.value.split("\n");
  const index = line - 1;
  const start = lines.slice(0, index).reduce((offset, text) => offset + text.length + 1, 0);
  work.focus();
  work.setSelectionRange(start, start + lines[index].length);
  revealLine(line);
}

function revealLine(line) {
  const styles = getComputedStyle(work);
  const lineHeight = parseFloat(styles.lineHeight);
  const top = parseFloat(styles.paddingTop) + (line - 1) * lineHeight;
  if (top < work.scrollTop) {
    work.scrollTop = top;
  } else if (top + lineHeight > work.scrollTop + work.clientHeight) {
    work.scrollTop = top + lineHeight - work.clientHeight;
  }
  syncScroll();
}

function evidence(issue, previousLine) {
  const panel = node("div", "evidence");
  let message;
  let note;
  if (issue.kind === "value-differs") {
    const { prev, curr, skippedUndefined } = issue.counterexample;
    const point = `At ${coordinates(issue.counterexample)}`;
    message = `${point}, line ${previousLine} gives ${displayNumber(prev)} and line ${issue.line} gives ${displayNumber(curr)}.`;
    if (skippedUndefined) {
      note = "Some earlier points were undefined and were skipped.";
    }
  } else if (issue.kind === "unreadable") {
    message = `Character ${issue.position}. ${issue.message}`;
  } else {
    const { lost, gained } = issue.counterexample;
    const witness = lost[0] ?? gained[0];
    const lostHere = lost.length > 0;
    const change = lostHere ? "Lost solution" : "Gained solution";
    const location = lostHere ? previousLine : issue.line;
    const other = lostHere ? issue.line : previousLine;
    const point = coordinates(witness);
    const result = witness.undefinedIn ? "is undefined" : "fails";
    message = `${change} at ${point}. Line ${location} holds there. Line ${other} ${result}.`;
  }

  const edit = node("button", "edit-button", `Edit line ${issue.line}`);
  edit.type = "button";
  edit.addEventListener("click", () => editLine(issue.line));
  const actions = node("div", "evidence-actions");
  actions.append(edit, node("p", "evidence-note", stopped));
  panel.append(node("p", "evidence-lead", message), actions);
  if (note) panel.append(node("p", "evidence-note", note));
  return { panel, message: [message, stopped, note].filter(Boolean).join(" ") };
}

function rungHeading(label, state, icon, className = "rung-heading") {
  const heading = node("div", className);
  const pair = node("span", "pair");
  const symbol = node("span", "rung-icon", icon);
  symbol.setAttribute("aria-hidden", "true");
  pair.append(symbol, node("span", "", label));
  heading.append(pair, node("span", "state", state));
  return heading;
}

function syncScroll() {
  numbers.scrollTop = work.scrollTop;
  highlight.style.setProperty("--editor-scroll", `${work.scrollTop}px`);
}

function renderNumbers(lines, issue) {
  const lineNumbers = lines.map((_, index) => {
    const line = index + 1;
    return node("span", issue?.line === line ? "flagged" : "", String(line));
  });

  numbers.replaceChildren(...lineNumbers);
  numbers.parentElement.style.setProperty("--line-digits", String(lines.length).length);
  highlight.hidden = !issue;
  if (issue) highlight.style.setProperty("--flag-index", issue.line - 1);
  syncScroll();
}

function render(issue = null) {
  const lines = work.value.split("\n");
  const nonblank = lines.map((line, index) => line.trim() ? index + 1 : null).filter(Boolean);
  renderNumbers(lines, issue);
  work.setAttribute("aria-invalid", String(issue?.kind === "unreadable"));

  firstLineIssue.replaceChildren();
  let witnessMessage = "";
  if (issue?.line === nonblank[0]) {
    const alert = node("div", "standalone-issue");
    const { panel, message } = evidence(issue);
    alert.append(rungHeading(`Line ${issue.line}`, "Unreadable", "!", "standalone-title"), panel);
    firstLineIssue.append(alert);
    witnessMessage = message;
  }

  const rungs = nonblank.slice(1).map((line, index) => {
    const previous = nonblank[index];
    const label = `Line ${previous} → ${line}`;
    if (issue?.line === line) {
      const { panel, message } = evidence(issue, previous);
      const unreadable = issue.kind === "unreadable";
      const rung = node("li", "rung broken");
      rung.append(rungHeading(label, unreadable ? "Unreadable" : "Breaks", unreadable ? "!" : "×"), panel);
      witnessMessage = message;
      return rung;
    }

    const agrees = checked && (!issue || line < issue.line);
    const rung = node("li", agrees ? "rung agrees" : "rung");
    rung.append(rungHeading(label, agrees ? "Agrees" : "Not checked", agrees ? "✓" : "·"));
    return rung;
  });
  ladder.replaceChildren(...rungs);

  let summary = "Each rung compares two lines.";
  if (issue) {
    summary = issue.kind === "unreadable" ? `Could not read line ${issue.line}.` : `First break at line ${issue.line}.`;
  } else if (nonblank.length < 2) {
    summary = "Enter at least two steps to compare.";
  } else if (checked) {
    summary = "All steps agree";
  }
  caption.textContent = summary;
  caption.classList.toggle("all-agree", checked && !issue && nonblank.length > 1);
  return witnessMessage ? `${summary} ${witnessMessage}` : summary;
}

function clearResult(message) {
  const hadResult = checked;
  checked = false;
  render();
  if (message && hadResult) announce(message);
}

for (const button of sampleButtons) {
  button.addEventListener("click", () => {
    work.value = sampleWorking[Number(button.dataset.sample)];
    work.scrollTop = 0;
    work.scrollLeft = 0;
    clearResult();
    announce(`Sample loaded. ${button.textContent}.`);
  });
  button.disabled = false;
}
work.addEventListener("input", () => clearResult("Working edited. Results cleared."));
work.addEventListener("scroll", syncScroll);
form.addEventListener("submit", event => {
  event.preventDefault();
  const issue = explain(work.value);
  checked = true;
  announce(render(issue));
  if (issue) revealLine(issue.line);
});

work.value = sampleWorking[0];
render();
work.readOnly = false;
check.disabled = false;
