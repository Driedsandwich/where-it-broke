import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { explain } from "../core/check.js";
import { samples } from "../samples.js";

test("MCP initializes, lists one schema, and returns the core result over stdio", () => {
  const tool = JSON.parse(readFileSync(new URL("../api/first_wrong_line.json", import.meta.url)));
  const work = samples[0].work;
  const messages = [
    { id: 1, method: "initialize", params: {
      protocolVersion: "2025-11-25", capabilities: {}, clientInfo: { name: "node-test", version: "1.0.0" }
    } },
    { method: "notifications/initialized" },
    { id: 2, method: "tools/list" },
    { id: 3, method: "tools/call", params: { name: tool.name, arguments: { work } } },
    { id: 4, method: "tools/call", params: { name: tool.name, arguments: { work: samples[3].work } } },
    { id: 5, method: "tools/call", params: { name: tool.name, arguments: { work: 3 } } },
    { id: 6, method: "tools/call", params: { name: "missing", arguments: { work } } },
    { id: 7, method: "ping" }
  ];
  const child = spawnSync(process.execPath, [fileURLToPath(new URL("../mcp/server.js", import.meta.url))], {
    input: messages.map(message => JSON.stringify({ jsonrpc: "2.0", ...message })).join("\n") + "\n",
    encoding: "utf8",
    timeout: 5000
  });
  assert.equal(child.error, undefined);
  assert.equal(child.status, 0, child.stderr);
  assert.equal(child.stderr, "");
  const replies = child.stdout.trim().split("\n").map(line => JSON.parse(line));
  assert.deepEqual(replies.map(reply => reply.id), [1, 2, 3, 4, 5, 6, 7]);
  assert.equal(replies[0].result.protocolVersion, "2025-11-25");
  assert.deepEqual(replies[0].result.capabilities, { tools: {} });
  assert.deepEqual(replies[1].result, { tools: [tool] });
  assert.deepEqual(replies[2].result.structuredContent, { issue: explain(work) });
  assert.deepEqual(JSON.parse(replies[2].result.content[0].text), replies[2].result.structuredContent);
  assert.deepEqual(replies[3].result.structuredContent, { issue: null });
  assert.equal(replies[4].result.isError, true);
  assert.equal(replies[5].error.code, -32602);
  assert.deepEqual(replies[6].result, {});
});
