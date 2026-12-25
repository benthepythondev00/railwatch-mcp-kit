#!/usr/bin/env node
/**
 * RailWatch MIT-licensed local stdio MCP wrapper (zero external dependencies, Node 18+).
 *
 * Bridges stdio MCP clients (Claude Desktop, Claude Code, Cursor, Windsurf, VS Code,
 * Codex CLI, LangChain, CrewAI) to RailWatch's live hosted Streamable HTTP MCP server
 * at https://alerts.listingrail.com/mcp across 130 field-level change monitors.
 *
 * Keyless tools (no API key or OAuth token required):
 *   - search
 *   - fetch
 *   - list_monitor_verticals
 *   - get_vertical_details
 *   - get_1688_sample_alerts
 *   - get_pricing_plans
 *   - create_free_monitor
 *   - verify_webhook_signature (runs locally using Node crypto)
 *
 * Account tools (require RAILWATCH_ACCESS_TOKEN OAuth 2.1 Bearer token):
 *   - list_my_monitors
 *   - get_recent_alerts
 *   - pause_my_monitor
 */

import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import readline from "node:readline";
import { fileURLToPath, pathToFileURL } from "node:url";

const DATA_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "data");

export const SERVER_INFO = {
  name: "railwatch-mcp-kit",
  title: "RailWatch Change-Monitor & Price-Drop Alerts MCP Wrapper",
  version: "1.1.0",
};

export const SUPPORTED_PROTOCOL_VERSIONS = [
  "2025-11-25",
  "2025-06-18",
  "2025-03-26",
  "2024-11-05",
];

export const DEFAULT_ENDPOINT =
  process.env.RAILWATCH_MCP_URL || "https://alerts.listingrail.com/mcp";

export const TOOLS = [
  {
    name: "search",
    title: "Search RailWatch verticals and sample alerts",
    description:
      "Search across all 130 live RailWatch change-monitor verticals, open sample datasets, and 1688 factory diff events. Keyless and free.",
    inputSchema: {
      type: "object",
      properties: {
        query: { type: "string", description: "Search keywords, e.g. 'tech stack', '1688', 'rent drop', 'greenhouse'." },
      },
      required: ["query"],
      additionalProperties: true,
    },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: "fetch",
    title: "Fetch a RailWatch record by ID",
    description:
      "Fetch the full structured specification, sample diffs, and canonical URL for an ID returned by search (e.g. 'vertical:tech-hiring-stack-alerts'). Keyless and free.",
    inputSchema: {
      type: "object",
      properties: {
        id: { type: "string", description: "Record ID returned by search." },
      },
      required: ["id"],
      additionalProperties: true,
    },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: "list_monitor_verticals",
    title: "List all 130 live RailWatch change monitors",
    description:
      "List all live RailWatch change-monitor verticals on alerts.listingrail.com with slugs, canonical URLs, descriptions, and tracked fields. Keyless and free.",
    inputSchema: {
      type: "object",
      properties: {},
      additionalProperties: true,
    },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: "get_vertical_details",
    title: "Inspect tracked fields and sample diffs for a vertical",
    description:
      "Return tracked fields, polling intervals, canonical monitor URL, and sample field-level diffs for any RailWatch vertical slug (e.g. 'tech-hiring-stack-alerts', '1688-image-search-saas', 'real-estate-rent-drops'). Keyless and free.",
    inputSchema: {
      type: "object",
      properties: {
        slug: {
          type: "string",
          default: "tech-hiring-stack-alerts",
          description: "Vertical slug from list_monitor_verticals.",
        },
      },
      additionalProperties: true,
    },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: "get_1688_sample_alerts",
    title: "Get 1688 wholesale factory price-drop sample diffs",
    description:
      "Return structured 1688 Image Search wholesale factory change-diff alert events (CNY/USD price drops, MOQ changes, supplier restocks). Keyless and free.",
    inputSchema: {
      type: "object",
      properties: {},
      additionalProperties: true,
    },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: "get_pricing_plans",
    title: "Get live RailWatch pricing tiers",
    description:
      "Return live RailWatch pricing tiers (Free $0/mo, Starter $9/mo, Pro $29/mo, Agency $99/mo), annual 20% discount rates, polling intervals, watch limits, and delivery channels. Keyless and free.",
    inputSchema: {
      type: "object",
      properties: {},
      additionalProperties: true,
    },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: "create_free_monitor",
    title: "Create a free RailWatch email monitor",
    description:
      "Create a live Free Trial RailWatch monitor ($0/mo, 3 active watches, 6-hour interval, Email alerts, no card required). Returns the watch ID and magic dashboard URL.",
    inputSchema: {
      type: "object",
      properties: {
        vertical: { type: "string", description: "Monitor vertical slug, e.g. 'tech-hiring-stack-alerts'." },
        query: { type: "string", description: "Target URL, domain, SKU, city, or search query." },
        email: { type: "string", description: "Email address to receive alerts (optional if OAuth token is set)." },
        name: { type: "string", description: "Optional human-readable watch name." },
      },
      required: ["vertical", "query"],
      additionalProperties: true,
    },
    annotations: { readOnlyHint: false, openWorldHint: true },
  },
  {
    name: "list_my_monitors",
    title: "List authenticated user's RailWatch monitors",
    description:
      "List the connected account's RailWatch monitors, active status, polling intervals, and alert channels. Requires RAILWATCH_ACCESS_TOKEN (OAuth 2.1 scope: monitors:read).",
    inputSchema: {
      type: "object",
      properties: {},
      additionalProperties: true,
    },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: "get_recent_alerts",
    title: "Get recent alerts for authenticated user",
    description:
      "Return recent field-level change events detected across the connected user's RailWatch monitors. Requires RAILWATCH_ACCESS_TOKEN (OAuth 2.1 scope: monitors:read).",
    inputSchema: {
      type: "object",
      properties: {
        limit: { type: "integer", description: "Optional maximum number of recent events to return." },
      },
      additionalProperties: true,
    },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: "pause_my_monitor",
    title: "Pause or resume a RailWatch monitor",
    description:
      "Pause or resume one of the connected user's RailWatch monitors by watch_id without deleting it. Requires RAILWATCH_ACCESS_TOKEN (OAuth 2.1 scope: monitors:write).",
    inputSchema: {
      type: "object",
      properties: {
        watch_id: { type: "string", description: "Watch ID to pause or resume." },
        paused: { type: "boolean", description: "True to pause, false to resume." },
      },
      required: ["watch_id"],
      additionalProperties: true,
    },
    annotations: { readOnlyHint: false, openWorldHint: false },
  },
  {
    name: "verify_webhook_signature",
    title: "Verify X-RailWatch-Signature HMAC-SHA256 locally",
    description:
      "Pure local helper that verifies a RailWatch webhook raw JSON body against an X-RailWatch-Signature header ('sha256=<hex>') using constant-time HMAC-SHA256. Never sends secrets over the network.",
    inputSchema: {
      type: "object",
      properties: {
        raw_body: { type: "string", description: "Exact raw UTF-8 webhook request body." },
        signature: { type: "string", description: "X-RailWatch-Signature header value ('sha256=...')." },
        secret: { type: "string", description: "Per-watch rwsec_... signing secret." },
      },
      required: ["raw_body", "signature", "secret"],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: "list_top10_verticals",
    title: "List Top 10 GSC-ranked vertical_micro_saas monitors and Tier-1 rivers",
    description:
      "Return the Top 10 GSC-ranked vertical_micro_saas RailWatch monitors with tracked fields, canonical URLs, and Tier-1 buyer river attachments (verified_gsc_intent, ai_organic, n8n_templates, mcp_registry, shopify_app, atlassian_forge). Runs locally with zero network latency.",
    inputSchema: {
      type: "object",
      properties: {
        river: {
          type: "string",
          description: "Optional filter for a Tier-1 river fit (e.g. 'shopify_app', 'atlassian_forge', 'n8n_templates').",
        },
      },
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: "get_workflow_template",
    title: "Export import-ready n8n or Make.com starter template for a Top 10 vertical",
    description:
      "Return a verified, import-ready MIT n8n workflow JSON or Make.com scenario blueprint JSON for any Top 10 vertical_micro_saas slug (e.g. 'arbeitsagentur-jobs-saas', 'aliexpress-product-saas', 'meta-ad-library-saas'). Runs locally with zero network latency.",
    inputSchema: {
      type: "object",
      properties: {
        slug: {
          type: "string",
          description: "Top 10 vertical slug from list_top10_verticals.",
        },
        platform: {
          type: "string",
          enum: ["n8n", "make"],
          default: "n8n",
          description: "Target automation platform: 'n8n' or 'make'.",
        },
      },
      required: ["slug"],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
];

export function listTop10VerticalsLocal({ river } = {}) {
  const riversData = JSON.parse(fs.readFileSync(path.join(DATA_DIR, "tier1-rivers.json"), "utf8"));
  let items = riversData.artifacts || [];
  if (river) {
    items = items.filter((item) => {
      const info = item[river];
      if (!info || typeof info !== "object") return false;
      const st = String(info.status || "");
      return !st.startsWith("skipped");
    });
  }
  return {
    factory: riversData.factory,
    updated: riversData.updated,
    river_filter: river || null,
    count: items.length,
    artifacts: items,
  };
}

export function getWorkflowTemplateLocal({ slug, platform = "n8n" } = {}) {
  const wfData = JSON.parse(fs.readFileSync(path.join(DATA_DIR, "workflows.json"), "utf8"));
  const entry = wfData.workflows?.[slug];
  if (!entry) {
    return {
      error: `Unknown Top 10 vertical slug: ${slug}`,
      available_slugs: Object.keys(wfData.workflows || {}),
    };
  }
  const plat = platform === "make" ? "make" : "n8n";
  return {
    slug,
    title: entry.title,
    monitor_url: entry.monitor_url,
    platform: plat,
    template: entry[plat],
  };
}

export function verifyWebhookSignatureLocal({ raw_body, signature, secret }) {
  const expected =
    "sha256=" +
    crypto
      .createHmac("sha256", String(secret || ""))
      .update(String(raw_body || ""), "utf8")
      .digest("hex");
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(String(signature || "").trim(), "utf8");
  const valid = a.length === b.length && crypto.timingSafeEqual(a, b);
  return { valid, expected_prefix: expected.slice(0, 15) + "..." };
}

export async function forwardRemoteToolCall(
  name,
  args = {},
  {
    endpoint = DEFAULT_ENDPOINT,
    accessToken = process.env.RAILWATCH_ACCESS_TOKEN || "",
    fetchImpl = fetch,
  } = {}
) {
  const headers = {
    "Content-Type": "application/json",
    Accept: "application/json, text/event-stream",
    "User-Agent": `${SERVER_INFO.name}/${SERVER_INFO.version}`,
  };
  if (accessToken) {
    headers.Authorization = accessToken.startsWith("Bearer ")
      ? accessToken
      : `Bearer ${accessToken}`;
  }

  const resp = await fetchImpl(endpoint, {
    method: "POST",
    headers,
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: Date.now(),
      method: "tools/call",
      params: { name, arguments: args || {} },
    }),
  });

  const text = await resp.text();
  if (!resp.ok) {
    return {
      isError: true,
      content: [
        {
          type: "text",
          text: `RailWatch MCP HTTP ${resp.status}: ${text.slice(0, 400)}`,
        },
      ],
    };
  }

  const parsed = JSON.parse(text);
  if (parsed.error) {
    return {
      isError: true,
      content: [
        {
          type: "text",
          text: `RailWatch MCP error (${parsed.error.code}): ${parsed.error.message}`,
        },
      ],
    };
  }
  return parsed.result || { content: [{ type: "text", text }] };
}

export async function handleJsonRpcMessage(msg, options = {}) {
  if (!msg || typeof msg !== "object" || msg.jsonrpc !== "2.0") {
    return {
      jsonrpc: "2.0",
      id: msg?.id ?? null,
      error: { code: -32600, message: "Invalid JSON-RPC 2.0 request" },
    };
  }

  const { id, method, params } = msg;

  // Notifications have no id and expect no response.
  if (id === undefined && method && method.startsWith("notifications/")) {
    return null;
  }

  if (method === "initialize") {
    const requested = params?.protocolVersion;
    const negotiated = SUPPORTED_PROTOCOL_VERSIONS.includes(requested)
      ? requested
      : SUPPORTED_PROTOCOL_VERSIONS[0];
    return {
      jsonrpc: "2.0",
      id,
      result: {
        protocolVersion: negotiated,
        capabilities: { tools: { listChanged: false } },
        serverInfo: SERVER_INFO,
        instructions:
          "Use list_monitor_verticals or search to browse all 130 live RailWatch change monitors (keyless), get_vertical_details to inspect sample field-level diffs, and create_free_monitor to start a free 3-watch email monitor at https://alerts.listingrail.com/.",
      },
    };
  }

  if (method === "ping") {
    return { jsonrpc: "2.0", id, result: {} };
  }

  if (method === "tools/list") {
    return { jsonrpc: "2.0", id, result: { tools: TOOLS } };
  }

  if (method === "tools/call") {
    const toolName = params?.name;
    const toolArgs = params?.arguments || {};
    const known = TOOLS.some((t) => t.name === toolName);
    if (!known) {
      return {
        jsonrpc: "2.0",
        id,
        error: { code: -32602, message: `Unknown tool: ${toolName}` },
      };
    }

    if (toolName === "verify_webhook_signature") {
      const outcome = verifyWebhookSignatureLocal(toolArgs);
      return {
        jsonrpc: "2.0",
        id,
        result: {
          content: [{ type: "text", text: JSON.stringify(outcome, null, 2) }],
        },
      };
    }

    if (toolName === "list_top10_verticals") {
      const outcome = listTop10VerticalsLocal(toolArgs);
      return {
        jsonrpc: "2.0",
        id,
        result: {
          content: [{ type: "text", text: JSON.stringify(outcome, null, 2) }],
        },
      };
    }

    if (toolName === "get_workflow_template") {
      const outcome = getWorkflowTemplateLocal(toolArgs);
      return {
        jsonrpc: "2.0",
        id,
        result: {
          isError: Boolean(outcome.error),
          content: [{ type: "text", text: JSON.stringify(outcome, null, 2) }],
        },
      };
    }

    const result = await forwardRemoteToolCall(toolName, toolArgs, options);
    return { jsonrpc: "2.0", id, result };
  }

  return {
    jsonrpc: "2.0",
    id,
    error: { code: -32601, message: `Method not found: ${method}` },
  };
}

export function startStdioServer(options = {}) {
  const rl = readline.createInterface({
    input: process.stdin,
    crlfDelay: Infinity,
  });
  rl.on("line", async (line) => {
    const trimmed = line.trim();
    if (!trimmed) return;
    let parsed;
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      process.stdout.write(
        JSON.stringify({
          jsonrpc: "2.0",
          id: null,
          error: { code: -32700, message: "Parse error" },
        }) + "\n"
      );
      return;
    }
    try {
      const reply = await handleJsonRpcMessage(parsed, options);
      if (reply !== null) {
        process.stdout.write(JSON.stringify(reply) + "\n");
      }
    } catch (err) {
      process.stdout.write(
        JSON.stringify({
          jsonrpc: "2.0",
          id: parsed?.id ?? null,
          error: { code: -32603, message: String(err?.message || err) },
        }) + "\n"
      );
    }
  });
}

const isMain =
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href;

if (isMain) {
  startStdioServer();
}
