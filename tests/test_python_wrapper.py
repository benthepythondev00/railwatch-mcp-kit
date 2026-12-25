"""Unit tests for the Python stdlib RailWatch stdio MCP wrapper and manifests."""
from __future__ import annotations

import hashlib
import hmac
import json
import pathlib
import re
import sys
import unittest

REPO_DIR = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(REPO_DIR / "python"))

import railwatch_mcp  # noqa: E402


class TestRailWatchPythonMCP(unittest.TestCase):
    def test_initialize_and_tools_list(self) -> None:
        init_res = railwatch_mcp.handle_message(
            {"jsonrpc": "2.0", "id": 1, "method": "initialize", "params": {"protocolVersion": "2025-03-26"}}
        )
        assert init_res is not None
        self.assertEqual(init_res["result"]["protocolVersion"], "2025-03-26")

        list_res = railwatch_mcp.handle_message({"jsonrpc": "2.0", "id": 2, "method": "tools/list"})
        assert list_res is not None
        names = {t["name"] for t in list_res["result"]["tools"]}
        self.assertEqual(len(names), 13)
        self.assertIn("list_monitor_verticals", names)
        self.assertIn("verify_webhook_signature", names)
        self.assertIn("list_top10_verticals", names)
        self.assertIn("get_workflow_template", names)

    def test_local_top10_and_workflow_tools(self) -> None:
        top10_res = railwatch_mcp.handle_message(
            {"jsonrpc": "2.0", "id": 21, "method": "tools/call", "params": {"name": "list_top10_verticals", "arguments": {}}}
        )
        assert top10_res is not None
        data = json.loads(top10_res["result"]["content"][0]["text"])
        self.assertEqual(data["count"], 10)

        wf_res = railwatch_mcp.handle_message(
            {
                "jsonrpc": "2.0",
                "id": 22,
                "method": "tools/call",
                "params": {"name": "get_workflow_template", "arguments": {"slug": "arbeitsagentur-jobs-saas", "platform": "make"}},
            }
        )
        assert wf_res is not None
        wf_data = json.loads(wf_res["result"]["content"][0]["text"])
        self.assertEqual(wf_data["platform"], "make")
        self.assertIsInstance(wf_data["template"]["flow"], list)

    def test_verify_webhook_signature_tool(self) -> None:
        body = '{"delivery_id":"dlv_py_1","events":[]}'
        secret = "rwsec_py_test_secret_0001"
        sig = "sha256=" + hmac.new(secret.encode(), body.encode(), hashlib.sha256).hexdigest()
        res = railwatch_mcp.handle_message(
            {
                "jsonrpc": "2.0",
                "id": 3,
                "method": "tools/call",
                "params": {
                    "name": "verify_webhook_signature",
                    "arguments": {"raw_body": body, "signature": sig, "secret": secret},
                },
            }
        )
        assert res is not None
        payload = json.loads(res["result"]["content"][0]["text"])
        self.assertTrue(payload["valid"])

    def test_forward_mock(self) -> None:
        called = []

        def fake_forward(name, args):
            called.append((name, args))
            return {"content": [{"type": "text", "text": '{"ok":true}'}]}

        res = railwatch_mcp.handle_message(
            {
                "jsonrpc": "2.0",
                "id": 4,
                "method": "tools/call",
                "params": {"name": "get_pricing_plans", "arguments": {}},
            },
            forward_fn=fake_forward,
        )
        assert res is not None
        self.assertEqual(called, [("get_pricing_plans", {})])
        self.assertIn('"ok":true', res["result"]["content"][0]["text"])

    def test_no_hardcoded_secrets(self) -> None:
        secret_pattern = re.compile(r"(?:ghp|gho|apify_api|sk_live|re_live)_[A-Za-z0-9]{12,}|rwsec_[a-f0-9]{24,}")
        for path in REPO_DIR.rglob("*"):
            if path.is_file() and ".git" not in path.parts and path.resolve() != pathlib.Path(__file__).resolve():
                text = path.read_text(encoding="utf-8", errors="ignore")
                self.assertIsNone(secret_pattern.search(text), msg=f"Secret-like token found in {path}")


if __name__ == "__main__":
    unittest.main()
