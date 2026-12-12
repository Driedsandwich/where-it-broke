// MCP stdio messages are one JSON-RPC object per line.
import { readFileSync } from "node:fs";
import { createInterface } from "node:readline";
import { stdin, stdout } from "node:process";
import { explain } from "../core/check.js";

const tool = JSON.parse(readFileSync(new URL("../api/first_wrong_line.json", import.meta.url), "utf8"));
const protocolVersion = "2025-11-25";
let initialized = false;
let ready = false;

const isObject = value => value !== null && typeof value === "object" && !Array.isArray(value);
const send = (id, payload) => stdout.write(JSON.stringify({ jsonrpc: "2.0", id, ...payload }) + "\n");
const error = (id, code, message) => send(id, { error: { code, message } });
const result = (id, value) => send(id, { result: value });
const textContent = text => [{ type: "text", text }];

for await (const line of createInterface({ input: stdin, crlfDelay: Infinity })) {
  let message;
  try {
    message = JSON.parse(line);
  } catch {
    error(null, -32700, "Parse error");
    continue;
  }
  if (!isObject(message) || message.jsonrpc !== "2.0") {
    error(null, -32600, "Invalid request");
    continue;
  }

  const { id, method, params } = message;
  if (id === undefined) {
    if (method === "notifications/initialized" && initialized) ready = true;
    continue;
  }
  if ((typeof id !== "string" && typeof id !== "number") || typeof method !== "string") {
    error(null, -32600, "Invalid request");
    continue;
  }

  if (method === "initialize") {
    if (initialized || typeof params?.protocolVersion !== "string") {
      error(id, -32602, "Expected a single initialize request with a protocolVersion.");
      continue;
    }
    initialized = true;
    result(id, {
      protocolVersion,
      capabilities: { tools: {} },
      serverInfo: { name: "first-wrong-line", version: "0.1.0" }
    });
  } else if (method === "ping") {
    result(id, {});
  } else if (!ready) {
    error(id, -32600, "Initialize the MCP session first.");
  } else if (method === "tools/list") {
    result(id, { tools: [tool] });
  } else if (method === "tools/call") {
    if (params?.name !== tool.name) {
      error(id, -32602, "Expected the first_wrong_line tool.");
      continue;
    }
    const input = params.arguments;
    if (!isObject(input) || typeof input.work !== "string" || Object.keys(input).length !== 1) {
      result(id, { isError: true, content: textContent("Expected an object with a single string field named work.") });
      continue;
    }
    const structuredContent = { issue: explain(input.work) };
    result(id, { structuredContent, content: textContent(JSON.stringify(structuredContent)) });
  } else {
    error(id, -32601, "Method not found");
  }
}
