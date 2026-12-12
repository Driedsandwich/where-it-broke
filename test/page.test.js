import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { once } from "node:events";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { extname, join } from "node:path";
import { after, before, describe, test } from "node:test";
import { setTimeout as delay } from "node:timers/promises";

const site = new URL("../", import.meta.url);
const source = path => readFile(new URL(path, site), "utf8");
const chromium = process.env.CHROME_BIN || ["chromium", "chromium-browser", "google-chrome", "chrome"]
  .find(command => spawnSync(command, ["--version"], { stdio: "ignore" }).status === 0);
const reason = "At x = 2, line 2 gives 7 and line 3 gives −1.";

function connect(child) {
  const pending = new Map();
  let nextId = 0;
  let buffer = "";
  child.stdio[4].setEncoding("utf8").on("data", chunk => {
    buffer += chunk;
    const messages = buffer.split("\0");
    buffer = messages.pop();
    for (const message of messages) {
      const { id, result, error } = JSON.parse(message);
      const reply = pending.get(id);
      if (!reply) continue;
      pending.delete(id);
      if (error) reply.reject(new Error(error.message));
      else reply.resolve(result);
    }
  });
  const rejectPending = error => {
    for (const { reject } of pending.values()) reject(error);
    pending.clear();
  };
  child.on("error", rejectPending);
  child.on("exit", code => rejectPending(new Error(`Chromium exited (${code})`)));

  return (method, params = {}, sessionId) => new Promise((resolve, reject) => {
    const id = ++nextId;
    pending.set(id, { resolve, reject });
    child.stdio[3].write(JSON.stringify({ id, method, params, sessionId }) + "\0", error => {
      if (error) {
        pending.delete(id);
        reject(error);
      }
    });
  });
}

describe("Page in Chromium", { skip: !chromium && "Set CHROME_BIN to a Chromium or Chrome executable." }, () => {
  let profile, browser, send, server, address, browserExit;

  before(async () => {
    profile = await mkdtemp(join(tmpdir(), "where-it-broke-"));
    browser = spawn(chromium, [
      "--headless", "--no-sandbox", "--no-first-run", "--disable-background-networking",
      "--disable-dev-shm-usage", "--remote-debugging-pipe", `--user-data-dir=${profile}`
    ], { stdio: ["ignore", "ignore", "ignore", "pipe", "pipe"] });
    browserExit = once(browser, "close");
    send = connect(browser);

    const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css" };
    server = createServer(async (request, response) => {
      const path = request.url.slice(1);
      if (!/^(index\.html|styles\.css|app\.js|samples\.js|offline\.js|core\/[a-z]+\.js)$/.test(path)) {
        response.writeHead(404).end();
        return;
      }
      response.writeHead(200, { "Content-Type": `${types[extname(path)]}; charset=utf-8` });
      response.end(await source(path));
    });
    server.listen(0, "127.0.0.1");
    await once(server, "listening");
    address = `http://127.0.0.1:${server.address().port}/index.html`;
  });

  after(async () => {
    try {
      if (browser?.pid) {
        await send("Browser.close").catch(() => browser.kill());
        await browserExit;
      }
    } finally {
      server?.close();
      if (profile) await rm(profile, { recursive: true, force: true });
    }
  });

  async function withPage({ width, height, file = false, reducedMotion = false }, run) {
    const mobile = width === 360;
    const { targetId } = await send("Target.createTarget", { url: "about:blank" });
    try {
      const { sessionId } = await send("Target.attachToTarget", { targetId, flatten: true });
      const command = (method, params) => send(method, params, sessionId);
      const evaluate = async expression => {
        const { result, exceptionDetails } = await command("Runtime.evaluate", { expression, returnByValue: true });
        assert.ok(!exceptionDetails, result.description);
        return result.value;
      };
      const select = (selector, expression) => evaluate(
        `(element => ${expression})(document.querySelector(${JSON.stringify(selector)}))`
      );
      const read = selector => select(selector, "element.textContent.trim()");
      const bounds = selector => select(selector, "element.getBoundingClientRect().toJSON()");
      const key = async (key, windowsVirtualKeyCode) => {
        const params = { key, code: key, windowsVirtualKeyCode };
        const down = key === "Enter" ? { type: "keyDown", text: "\r" } : { type: "rawKeyDown" };
        await command("Input.dispatchKeyEvent", { ...params, ...down });
        await command("Input.dispatchKeyEvent", { ...params, type: "keyUp" });
      };
      const click = async selector => {
        const { x, y, width, height } = await bounds(selector);
        const position = { x: x + width / 2, y: y + height / 2, button: "left", clickCount: 1 };
        await command("Input.dispatchMouseEvent", { ...position, type: "mousePressed" });
        await command("Input.dispatchMouseEvent", { ...position, type: "mouseReleased" });
      };

      await command("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile });
      if (mobile) await command("Emulation.setTouchEmulationEnabled", { enabled: true });
      if (reducedMotion) await command("Emulation.setEmulatedMedia", {
        features: [{ name: "prefers-reduced-motion", value: "reduce" }]
      });
      await command("Page.navigate", { url: file ? new URL("index.html", site).href : address });
      let ready = false;
      for (let attempt = 0; !ready && attempt < 80; attempt += 1) {
        ready = await evaluate('document.querySelector("#check")?.disabled === false');
        if (!ready) await delay(25);
      }
      assert.ok(ready, "Checker loaded and is ready");
      await run({ evaluate, read, bounds, key, click, select, command });
    } finally {
      await send("Target.closeTarget", { targetId });
    }
  }

  test("360 × 780 shows the full third rung before Check and the red line, label and reason after", async () => {
    await withPage({ width: 360, height: 780 }, async ({ bounds, click, evaluate, read, select }) => {
      async function firstScreen(selector) {
        const box = await bounds(selector);
        assert.ok(box.top >= 0 && box.bottom <= 780 && box.left >= 0 && box.right <= 360 && box.height > 0, selector);
        assert.equal(await select(selector, "getComputedStyle(element).visibility"), "visible");
      }
      assert.deepEqual(await evaluate("[innerWidth, innerHeight, scrollY]"), [360, 780, 0]);
      assert.equal(await read("#steps li:nth-child(3) .pair > :last-child"), "Line 3 → 4");
      await firstScreen("#steps li:nth-child(3)");

      await click("#check");
      assert.equal(await evaluate("scrollY"), 0);
      assert.equal(await read(".flagged"), "3");
      assert.equal(await read(".broken .state"), "Breaks");
      assert.equal(await read(".evidence-lead"), reason);
      assert.equal(await evaluate('getComputedStyle(document.querySelector("#line-highlight"), "::before").borderLeftColor'), "rgb(161, 43, 64)");
      for (const selector of [".flagged", ".broken .state", ".evidence-lead", ".edit-button", ".evidence-actions .evidence-note"]) {
        await firstScreen(selector);
      }
    });
  });

  test("Check → Tab → Edit line 3 → correct → Check clears the break", async () => {
    for (const file of [false, true]) {
      await withPage({ width: 1440, height: 900, file }, async ({ key, read, select, evaluate, command }) => {
        for (let tab = 0; tab < 6; tab += 1) await key("Tab", 9);
        assert.equal(await evaluate("document.activeElement.id"), "check");
        await key("Enter", 13);
        assert.equal(await read(".flagged"), "3");
        assert.equal(await read(".broken .state"), "Breaks");
        assert.equal(await read(".evidence-lead"), reason);
        assert.equal(await read(".broken + .rung .state"), "Not checked");
        assert.equal(await read(".evidence-actions .evidence-note"), "Checking stopped here. Edit and check again.");

        await key("Tab", 9);
        assert.equal(await evaluate("document.activeElement.textContent"), "Edit line 3");
        assert.equal(await select(".edit-button", 'element.matches(":focus-visible")'), true);
        await key("Enter", 13);
        assert.equal(await evaluate("document.activeElement.id"), "work");
        const before = await select("#work", "element.value");
        assert.equal(await select("#work", "element.value.slice(element.selectionStart, element.selectionEnd)"), "2x - 4 + 3x - 7");
        await command("Input.insertText", { text: "2x + 4 + 3x - 7" });
        assert.equal(await select("#work", "element.value"), before.replace("2x - 4 + 3x - 7", "2x + 4 + 3x - 7"));
        await key("Tab", 9);
        assert.equal(await evaluate("document.activeElement.id"), "check");
        await key("Enter", 13);
        assert.equal(await read("#ladder-caption"), "All steps agree");
        assert.equal(await read("#announcement"), "All steps agree");
        assert.equal(await select("#line-highlight", "element.hidden"), true);
        assert.deepEqual(await evaluate("[...document.querySelectorAll('.rung .state')].map(element => element.textContent)"), ["Agrees", "Agrees", "Agrees"]);
        assert.equal(await evaluate("document.querySelector('.flagged, .broken, .edit-button')"), null);
      });
    }
  });

  test("Dividing by x loads in one click and names x = 0 as the lost solution", async () => {
    await withPage({ width: 360, height: 780 }, async ({ bounds, click, read, select }) => {
      assert.equal(await read(".sample-heading p"), "Test expression values · Match equation solutions");
      assert.ok((await bounds(".sample-heading p")).height < 20, "Sample description fits one line");
      assert.equal(await read('[data-sample="1"]'), "Dividing by x");
      await click('[data-sample="1"]');
      const working = "x^2 = 2x\nx(x - 2) = 0\nx - 2 = 0";
      assert.equal(await select("#work", "element.value"), working);
      await click("#check");
      assert.equal(await read(".broken .state"), "Breaks");
      assert.equal(await read(".evidence-lead"), "Lost solution at x = 0. Line 2 holds there. Line 3 fails.");
      assert.deepEqual(await select(".evidence", "[...element.querySelectorAll('p, button')].map(item => item.textContent)"), [
        "Lost solution at x = 0. Line 2 holds there. Line 3 fails.",
        "Edit line 3",
        "Checking stopped here. Edit and check again."
      ]);
      assert.equal(await select("#work", "element.value"), working);
    });
  });

  test("The Working label describes a fully editable, line-based text area", async () => {
    await withPage({ width: 1440, height: 900 }, async ({ select, click, read, command }) => {
      assert.equal(await select("#work", "element.labels[0].textContent"), "Working");
      assert.equal(await read("#work-help"), "Edit the whole block. One step per line.");
      assert.equal(await select("#work", "element.readOnly"), false);
      await click("#work");
      await select("#work", "element.select()");
      await command("Input.insertText", { text: "x\nx + 0" });
      await click("#check");
      assert.equal(await read("#ladder-caption"), "All steps agree");
      assert.equal(await read("#steps .pair > :last-child"), "Line 1 → 2");
    });
  });

  test("The phone page reflows and respects reduced motion with only local resources", async () => {
    await withPage({ width: 360, height: 780, reducedMotion: true }, async ({ evaluate, click }) => {
      const size = "[document.documentElement.scrollWidth, innerWidth]";
      assert.deepEqual(await evaluate(size), [360, 360]);
      await click("#check");
      assert.deepEqual(await evaluate(size), [360, 360]);
      assert.equal(await evaluate('matchMedia("(prefers-reduced-motion: reduce)").matches'), true);
      assert.equal(await evaluate("getComputedStyle(document.documentElement).scrollBehavior"), "auto");
      assert.equal(await evaluate("document.getAnimations().length"), 0);
      assert.equal(await evaluate("document.fonts.size"), 0);
      assert.equal(await evaluate('performance.getEntriesByType("resource").every(entry => new URL(entry.name).origin === location.origin)'), true);
    });
  });
});

test("Contrast meets WCAG 2.2 AA for the page palette", async () => {
  const css = await source("styles.css");
  const colors = Object.fromEntries([...css.matchAll(/--([\w-]+): (#\p{ASCII_Hex_Digit}{6});/gu)]
    .map(([, name, color]) => [name, color]));
  function luminance(color) {
    const channels = color.slice(1).match(/../g).map(hex => parseInt(hex, 16) / 255);
    const linear = channels.map(channel => channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4);
    return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
  }
  function contrast(first, second, minimum) {
    const light = [luminance(colors[first]), luminance(colors[second])].sort((a, b) => b - a);
    assert.ok((light[0] + 0.05) / (light[1] + 0.05) >= minimum, `${first} against ${second}`);
  }
  assert.equal(colors.accent, "#2848c6");
  assert.equal(colors.break, "#a12b40");
  assert.deepEqual(
    [colors.canvas, colors.surface, colors.subtle, colors.stripe, colors["break-wash"]],
    ["#f2f4f8", "#ffffff", "#f8f9fc", "#eef1f6", "#fff0f2"]
  );
  for (const surface of ["surface", "canvas", "subtle", "stripe", "break-wash"]) {
    for (const text of ["ink", "muted", "break"]) contrast(text, surface, 4.5);
    contrast("focus", surface, 3);
  }
  contrast("surface", "accent", 4.5);
  contrast("surface", "accent-hover", 4.5);
  contrast("control", "surface", 3);
  contrast("control", "subtle", 3);
});

test("Prior work and public tool descriptions match the page", async () => {
  const [html, readme, llms, schema, mcp, license] = await Promise.all(
    ["index.html", "README.md", "llms.txt", "api/first_wrong_line.json", "mcp/index.html", "LICENSE"].map(source)
  );
  for (const content of [html, readme]) {
    assert.match(content, /closest earlier tool was CheckMySteps \(justinmath\.com, 2019\)\. It was a tool that/);
    assert.match(content, /https:\/\/www\.justinmath\.com\/checkmysteps\//);
    assert.match(content, /shows only one counterexample at the first break, including a gained or lost solution/);
    assert.match(content, /The explanation and correction are left to the learner\./);
    assert.doesNotMatch(content, /fictional/i);
  }
  for (const content of [html, readme, llms, JSON.parse(schema).description, mcp]) {
    assert.match(content, /Checking stops at the first issue\./);
    assert.match(content.replace(/\s+/g, " "), /gained or lost/);
  }
  assert.match(license, /^MIT License\n/);
});

test("The offline snapshot matches the five local modules", async () => {
  const offline = await source("offline.js");
  const modules = [...offline.matchAll(/\/\/ ([\w/.]+\.js)\n  const \w+ = moduleURL\((\[[\s\S]*?\n  \])/g)];
  assert.deepEqual(modules.map(([, path]) => path), ["core/algebra.js", "core/equations.js", "core/check.js", "samples.js", "app.js"]);
  for (const [, path, snapshot] of modules) {
    assert.equal(JSON.parse(snapshot).join("\n"), await source(path), path);
  }
});
