#!/usr/bin/env python3
"""Zero-dependency Python 3.10+ MIT stdio MCP wrapper for RailWatch (alerts.listingrail.com).

Bridges stdio MCP clients to RailWatch's hosted Streamable HTTP MCP server at
https://alerts.listingrail.com/mcp across 130 live field-level change monitors.
"""
from __future__ import annotations

import hashlib
import hmac
import json
import os
import pathlib
import sys
import time
import urllib.error
import urllib.request
from typing import Any

DATA_DIR = pathlib.Path(__file__).resolve().parent.parent / "data"

SERVER_INFO = {
    "name": "railwatch-mcp-kit-python",
    "title": "RailWatch Change-Monitor & Price-Drop Alerts MCP Wrapper (Python)",
    "version": "1.1.0",
}

SUPPORTED_PROTOCOL_VERSIONS = [
    "2025-11-25",
    "2025-06-18",
    "2025-03-26",
    "2024-11-05",
]

DEFAULT_ENDPOINT = os.environ.get("RAILWATCH_MCP_URL", "https://alerts.listingrail.com/mcp")

TOOLS: list[dict[str, Any]] = [
    {
        "name": "search",
        "title": "Search RailWatch verticals and sample alerts",
        "description": "Search across all 130 live RailWatch change-monitor verticals, open sample datasets, and 1688 factory diff events. Keyless and free.",
        "inputSchema": {
            "type": "object",
            "properties": {"query": {"type": "string"}},
            "required": ["query"],
            "additionalProperties": True,
        },
        "annotations": {"readOnlyHint": True, "openWorldHint": False},
    },
    {
        "name": "fetch",
        "title": "Fetch a RailWatch record by ID",
        "description": "Fetch full structured specification, sample diffs, and canonical URL for a record ID returned by search. Keyless and free.",
        "inputSchema": {
            "type": "object",
            "properties": {"id": {"type": "string"}},
            "required": ["id"],
            "additionalProperties": True,
        },
        "annotations": {"readOnlyHint": True, "openWorldHint": False},
    },
    {
        "name": "list_monitor_verticals",
        "title": "List all 130 live RailWatch change monitors",
        "description": "List all live RailWatch change-monitor verticals on alerts.listingrail.com with slugs, canonical URLs, and tracked fields. Keyless and free.",
        "inputSchema": {"type": "object", "properties": {}, "additionalProperties": True},
        "annotations": {"readOnlyHint": True, "openWorldHint": False},
    },
    {
        "name": "get_vertical_details",
        "title": "Inspect tracked fields and sample diffs for a vertical",
        "description": "Return tracked fields, polling intervals, canonical monitor URL, and sample field-level diffs for any RailWatch vertical slug. Keyless and free.",
        "inputSchema": {
            "type": "object",
            "properties": {"slug": {"type": "string", "default": "tech-hiring-stack-alerts"}},
            "additionalProperties": True,
        },
        "annotations": {"readOnlyHint": True, "openWorldHint": False},
    },
    {
        "name": "get_1688_sample_alerts",
        "title": "Get 1688 wholesale factory price-drop sample diffs",
        "description": "Return structured 1688 Image Search wholesale factory change-diff alert events. Keyless and free.",
        "inputSchema": {"type": "object", "properties": {}, "additionalProperties": True},
        "annotations": {"readOnlyHint": True, "openWorldHint": False},
    },
    {
        "name": "get_pricing_plans",
        "title": "Get live RailWatch pricing tiers",
        "description": "Return live RailWatch pricing tiers (Free $0/mo, Starter $9/mo, Pro $29/mo, Agency $99/mo). Keyless and free.",
        "inputSchema": {"type": "object", "properties": {}, "additionalProperties": True},
        "annotations": {"readOnlyHint": True, "openWorldHint": False},
    },
    {
        "name": "create_free_monitor",
        "title": "Create a free RailWatch email monitor",
        "description": "Create a live Free Trial RailWatch monitor ($0/mo, 3 active watches, 6-hour interval, Email alerts, no card required).",
        "inputSchema": {
            "type": "object",
            "properties": {
                "vertical": {"type": "string"},
                "query": {"type": "string"},
                "email": {"type": "string"},
                "name": {"type": "string"},
            },
            "required": ["vertical", "query"],
            "additionalProperties": True,
        },
        "annotations": {"readOnlyHint": False, "openWorldHint": True},
    },
    {
        "name": "list_my_monitors",
        "title": "List authenticated user's RailWatch monitors",
        "description": "List the connected account's RailWatch monitors. Requires RAILWATCH_ACCESS_TOKEN.",
        "inputSchema": {"type": "object", "properties": {}, "additionalProperties": True},
        "annotations": {"readOnlyHint": True, "openWorldHint": False},
    },
    {
        "name": "get_recent_alerts",
        "title": "Get recent alerts for authenticated user",
        "description": "Return recent field-level change events detected across the connected user's monitors. Requires RAILWATCH_ACCESS_TOKEN.",
        "inputSchema": {
            "type": "object",
            "properties": {"limit": {"type": "integer"}},
            "additionalProperties": True,
        },
        "annotations": {"readOnlyHint": True, "openWorldHint": False},
    },
    {
        "name": "pause_my_monitor",
        "title": "Pause or resume a RailWatch monitor",
        "description": "Pause or resume one of the connected user's RailWatch monitors by watch_id. Requires RAILWATCH_ACCESS_TOKEN.",
        "inputSchema": {
            "type": "object",
            "properties": {"watch_id": {"type": "string"}, "paused": {"type": "boolean"}},
            "required": ["watch_id"],
            "additionalProperties": True,
        },
        "annotations": {"readOnlyHint": False, "openWorldHint": False},
    },
    {
        "name": "verify_webhook_signature",
        "title": "Verify X-RailWatch-Signature HMAC-SHA256 locally",
        "description": "Pure local constant-time HMAC-SHA256 verifier for X-RailWatch-Signature.",
        "inputSchema": {
            "type": "object",
            "properties": {
                "raw_body": {"type": "string"},
                "signature": {"type": "string"},
                "secret": {"type": "string"},
            },
            "required": ["raw_body", "signature", "secret"],
            "additionalProperties": False,
        },
        "annotations": {"readOnlyHint": True, "openWorldHint": False},
    },
    {
        "name": "list_top10_verticals",
        "title": "List Top 10 GSC-ranked vertical_micro_saas monitors and Tier-1 rivers",
        "description": "Return the Top 10 GSC-ranked vertical_micro_saas RailWatch monitors and Tier-1 river attachments locally.",
        "inputSchema": {
            "type": "object",
            "properties": {"river": {"type": "string"}},
            "additionalProperties": False,
        },
        "annotations": {"readOnlyHint": True, "openWorldHint": False},
    },
    {
        "name": "get_workflow_template",
        "title": "Export import-ready n8n or Make.com starter template for a Top 10 vertical",
        "description": "Return a verified MIT n8n workflow JSON or Make.com blueprint JSON for any Top 10 vertical slug locally.",
        "inputSchema": {
            "type": "object",
            "properties": {
                "slug": {"type": "string"},
                "platform": {"type": "string", "enum": ["n8n", "make"], "default": "n8n"},
            },
            "required": ["slug"],
            "additionalProperties": False,
        },
        "annotations": {"readOnlyHint": True, "openWorldHint": False},
    },
]

TOOL_NAMES = {tool["name"] for tool in TOOLS}


def list_top10_verticals_local(river: str | None = None) -> dict[str, Any]:
    rivers_data = json.loads((DATA_DIR / "tier1-rivers.json").read_text(encoding="utf-8"))
    items = rivers_data.get("artifacts", [])
    if river:
        items = [
            item for item in items
            if isinstance(item.get(river), dict) and not str(item[river].get("status", "")).startswith("skipped")
        ]
    return {
        "factory": rivers_data.get("factory"),
        "updated": rivers_data.get("updated"),
        "river_filter": river,
        "count": len(items),
        "artifacts": items,
    }


def get_workflow_template_local(slug: str, platform: str = "n8n") -> dict[str, Any]:
    wf_data = json.loads((DATA_DIR / "workflows.json").read_text(encoding="utf-8"))
    entry = wf_data.get("workflows", {}).get(slug)
    if not entry:
        return {"error": f"Unknown Top 10 vertical slug: {slug}", "available_slugs": list(wf_data.get("workflows", {}).keys())}
    plat = "make" if platform == "make" else "n8n"
    return {
        "slug": slug,
        "title": entry["title"],
        "monitor_url": entry["monitor_url"],
        "platform": plat,
        "template": entry[plat],
    }


def verify_webhook_signature_local(raw_body: str, signature: str, secret: str) -> dict[str, Any]:
    expected = "sha256=" + hmac.new(
        secret.encode("utf-8"),
        raw_body.encode("utf-8"),
        hashlib.sha256,
    ).hexdigest()
    valid = hmac.compare_digest(expected, (signature or "").strip())
    return {"valid": valid, "expected_prefix": expected[:15] + "..."}


def forward_remote_tool_call(
    name: str,
    arguments: dict[str, Any],
    endpoint: str = DEFAULT_ENDPOINT,
    access_token: str | None = None,
) -> dict[str, Any]:
    token = access_token if access_token is not None else os.environ.get("RAILWATCH_ACCESS_TOKEN", "")
    headers = {
        "Content-Type": "application/json",
        "Accept": "application/json, text/event-stream",
        "User-Agent": f"{SERVER_INFO['name']}/{SERVER_INFO['version']}",
    }
    if token:
        headers["Authorization"] = token if token.startswith("Bearer ") else f"Bearer {token}"

    payload = json.dumps(
        {
            "jsonrpc": "2.0",
            "id": int(time.time() * 1000),
            "method": "tools/call",
            "params": {"name": name, "arguments": arguments or {}},
        }
    ).encode("utf-8")

    req = urllib.request.Request(endpoint, data=payload, headers=headers, method="POST")
    try:
        with urllib.request.urlopen(req, timeout=20) as resp:
            raw = resp.read().decode("utf-8")
    except urllib.error.HTTPError as exc:
        body = exc.read().decode("utf-8", errors="replace")[:400]
        return {"isError": True, "content": [{"type": "text", "text": f"RailWatch MCP HTTP {exc.code}: {body}"}]}
    except urllib.error.URLError as exc:
        return {"isError": True, "content": [{"type": "text", "text": f"RailWatch MCP network error: {exc.reason}"}]}

    parsed = json.loads(raw)
    if "error" in parsed and parsed["error"]:
        err = parsed["error"]
        return {
            "isError": True,
            "content": [{"type": "text", "text": f"RailWatch MCP error ({err.get('code')}): {err.get('message')}"}],
        }
    return parsed.get("result", {"content": [{"type": "text", "text": raw}]})


def handle_message(msg: Any, forward_fn=forward_remote_tool_call) -> dict[str, Any] | None:
    if not isinstance(msg, dict) or msg.get("jsonrpc") != "2.0":
        return {"jsonrpc": "2.0", "id": None, "error": {"code": -32600, "message": "Invalid JSON-RPC 2.0 request"}}

    msg_id = msg.get("id")
    method = msg.get("method")
    params = msg.get("params") or {}

    if "id" not in msg and isinstance(method, str) and method.startswith("notifications/"):
        return None

    if method == "initialize":
        req_ver = params.get("protocolVersion")
        negotiated = req_ver if req_ver in SUPPORTED_PROTOCOL_VERSIONS else SUPPORTED_PROTOCOL_VERSIONS[0]
        return {
            "jsonrpc": "2.0",
            "id": msg_id,
            "result": {
                "protocolVersion": negotiated,
                "capabilities": {"tools": {"listChanged": False}},
                "serverInfo": SERVER_INFO,
            },
        }

    if method == "ping":
        return {"jsonrpc": "2.0", "id": msg_id, "result": {}}

    if method == "tools/list":
        return {"jsonrpc": "2.0", "id": msg_id, "result": {"tools": TOOLS}}

    if method == "tools/call":
        tool_name = params.get("name")
        tool_args = params.get("arguments") or {}
        if tool_name not in TOOL_NAMES:
            return {"jsonrpc": "2.0", "id": msg_id, "error": {"code": -32602, "message": f"Unknown tool: {tool_name}"}}

        if tool_name == "verify_webhook_signature":
            outcome = verify_webhook_signature_local(
                str(tool_args.get("raw_body", "")),
                str(tool_args.get("signature", "")),
                str(tool_args.get("secret", "")),
            )
            return {
                "jsonrpc": "2.0",
                "id": msg_id,
                "result": {"content": [{"type": "text", "text": json.dumps(outcome, indent=2)}]},
            }

        if tool_name == "list_top10_verticals":
            outcome = list_top10_verticals_local(tool_args.get("river"))
            return {
                "jsonrpc": "2.0",
                "id": msg_id,
                "result": {"content": [{"type": "text", "text": json.dumps(outcome, indent=2)}]},
            }

        if tool_name == "get_workflow_template":
            outcome = get_workflow_template_local(
                str(tool_args.get("slug", "")),
                str(tool_args.get("platform", "n8n")),
            )
            return {
                "jsonrpc": "2.0",
                "id": msg_id,
                "result": {
                    "isError": bool(outcome.get("error")),
                    "content": [{"type": "text", "text": json.dumps(outcome, indent=2)}],
                },
            }

        result = forward_fn(tool_name, tool_args)
        return {"jsonrpc": "2.0", "id": msg_id, "result": result}

    return {"jsonrpc": "2.0", "id": msg_id, "error": {"code": -32601, "message": f"Method not found: {method}"}}


def main() -> int:
    for raw_line in sys.stdin:
        line = raw_line.strip()
        if not line:
            continue
        try:
            msg = json.loads(line)
        except json.JSONDecodeError:
            sys.stdout.write(json.dumps({"jsonrpc": "2.0", "id": None, "error": {"code": -32700, "message": "Parse error"}}) + "\n")
            sys.stdout.flush()
            continue
        reply = handle_message(msg)
        if reply is not None:
            sys.stdout.write(json.dumps(reply) + "\n")
            sys.stdout.flush()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
