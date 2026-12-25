#!/usr/bin/env node
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  TOOLS,
  handleJsonRpcMessage,
  verifyWebhookSignatureLocal,
} from "../src/server.mjs";

const REPO_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

async function run() {
  // 1. Initialize handshake
  const initRes = await handleJsonRpcMessage({
    jsonrpc: "2.0",
    id: 1,
    method: "initialize",
    params: { protocolVersion: "2025-03-26" },
  });
  assert.equal(initRes.result.protocolVersion, "2025-03-26");
  assert.equal(initRes.result.serverInfo.name, "railwatch-mcp-kit");

  // 2. Notification returns null
  const notifRes = await handleJsonRpcMessage({
    jsonrpc: "2.0",
    method: "notifications/initialized",
  });
  assert.equal(notifRes, null);

  // 3. tools/list returns all 13 tools
  const listRes = await handleJsonRpcMessage({
    jsonrpc: "2.0",
    id: 2,
    method: "tools/list",
  });
  assert.equal(listRes.result.tools.length, 13);
  assert.equal(listRes.result.tools.length, TOOLS.length);
  assert.ok(listRes.result.tools.some((t) => t.name === "list_monitor_verticals"));
  assert.ok(listRes.result.tools.some((t) => t.name === "verify_webhook_signature"));
  assert.ok(listRes.result.tools.some((t) => t.name === "list_top10_verticals"));
  assert.ok(listRes.result.tools.some((t) => t.name === "get_workflow_template"));

  // 3b. Local Top 10 & workflow template tools
  const top10Res = await handleJsonRpcMessage({
    jsonrpc: "2.0",
    id: 21,
    method: "tools/call",
    params: { name: "list_top10_verticals", arguments: {} },
  });
  const top10Data = JSON.parse(top10Res.result.content[0].text);
  assert.equal(top10Data.count, 10);

  const shopifyRes = await handleJsonRpcMessage({
    jsonrpc: "2.0",
    id: 22,
    method: "tools/call",
    params: { name: "list_top10_verticals", arguments: { river: "shopify_app" } },
  });
  assert.equal(JSON.parse(shopifyRes.result.content[0].text).count, 5);

  const wfRes = await handleJsonRpcMessage({
    jsonrpc: "2.0",
    id: 23,
    method: "tools/call",
    params: { name: "get_workflow_template", arguments: { slug: "aliexpress-product-saas", platform: "n8n" } },
  });
  const wfData = JSON.parse(wfRes.result.content[0].text);
  assert.equal(wfData.slug, "aliexpress-product-saas");
  assert.ok(Array.isArray(wfData.template.nodes));

  // 4. Local verify_webhook_signature tool
  const body = '{"delivery_id":"dlv_1","events":[]}';
  const secret = "rwsec_local_unit_test_secret_0001";
  const sig = "sha256=" + crypto.createHmac("sha256", secret).update(body, "utf8").digest("hex");
  const okCheck = verifyWebhookSignatureLocal({ raw_body: body, signature: sig, secret });
  assert.equal(okCheck.valid, true);
  const badCheck = verifyWebhookSignatureLocal({ raw_body: body, signature: "sha256=bad", secret });
  assert.equal(badCheck.valid, false);

  const localCallRes = await handleJsonRpcMessage({
    jsonrpc: "2.0",
    id: 3,
    method: "tools/call",
    params: {
      name: "verify_webhook_signature",
      arguments: { raw_body: body, signature: sig, secret },
    },
  });
  assert.equal(JSON.parse(localCallRes.result.content[0].text).valid, true);

  // 5. Mocked remote forwarding for list_monitor_verticals
  let capturedUrl = "";
  let capturedAuth = "";
  const mockFetch = async (url, init) => {
    capturedUrl = url;
    capturedAuth = init.headers.Authorization || "";
    return {
      ok: true,
      status: 200,
      text: async () =>
        JSON.stringify({
          jsonrpc: "2.0",
          id: 99,
          result: { content: [{ type: "text", text: '{"verticals":[{"slug":"tech-hiring-stack-alerts"}]}' }] },
        }),
    };
  };
  const remoteRes = await handleJsonRpcMessage(
    {
      jsonrpc: "2.0",
      id: 4,
      method: "tools/call",
      params: { name: "list_monitor_verticals", arguments: {} },
    },
    { endpoint: "https://alerts.listingrail.com/mcp", accessToken: "tok_test", fetchImpl: mockFetch }
  );
  assert.equal(capturedUrl, "https://alerts.listingrail.com/mcp");
  assert.equal(capturedAuth, "Bearer tok_test");
  assert.ok(remoteRes.result.content[0].text.includes("tech-hiring-stack-alerts"));

  // 6. Unknown tool returns -32602
  const unknownRes = await handleJsonRpcMessage({
    jsonrpc: "2.0",
    id: 5,
    method: "tools/call",
    params: { name: "nonexistent_tool", arguments: {} },
  });
  assert.equal(unknownRes.error.code, -32602);

  // 7. Validate server.json, glama.json, schema.jsonld, and JSON configs
  const serverJson = JSON.parse(fs.readFileSync(path.join(REPO_DIR, "server.json"), "utf8"));
  assert.equal(serverJson.name, "io.github.benthepythondev00/railwatch");
  assert.ok(serverJson.description.length <= 100, `server.json description too long: ${serverJson.description.length}`);
  assert.equal(serverJson.remotes[0].url, "https://alerts.listingrail.com/mcp");
  const glamaJson = JSON.parse(fs.readFileSync(path.join(REPO_DIR, "glama.json"), "utf8"));
  assert.ok(glamaJson.maintainers.includes("benthepythondev00"));
  const schemaLd = JSON.parse(fs.readFileSync(path.join(REPO_DIR, "schema.jsonld"), "utf8"));
  assert.equal(schemaLd["@context"], "https://schema.org");
  assert.equal(schemaLd["@graph"].length, 2);

  for (const cfg of [
    "claude-desktop.json",
    "cursor.mcp.json",
    "windsurf.mcp.json",
    "vscode.mcp.json",
    "chatgpt-responses-api.json",
  ]) {
    JSON.parse(fs.readFileSync(path.join(REPO_DIR, "configs", cfg), "utf8"));
  }

  console.log("ok: all railwatch-mcp-kit Node.js tests passed");
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
