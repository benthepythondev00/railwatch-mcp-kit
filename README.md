# RailWatch MCP Kit (MIT)

**RailWatch MCP Kit** is an open-source, MIT-licensed, zero-dependency local stdio MCP wrapper (Node.js 18+ and Python 3.10+) and 8-client configuration kit for [RailWatch by Listingrail](https://alerts.listingrail.com/). Connect Claude Desktop, Claude Code, Cursor, Windsurf, VS Code, Codex CLI, ChatGPT, or OpenAI Agents SDK to RailWatch's **186 live field-level change monitors**, browse the Top 10 GSC-ranked `vertical_micro_saas` monitors offline, and export import-ready n8n workflows and Make.com blueprints directly from MCP.

Last updated: **2026-12-25**

## Two ways to connect

1. **Hosted Streamable HTTP MCP (zero install)**: Connect directly to `https://alerts.listingrail.com/mcp` (supports OAuth 2.1 + PKCE S256 + DCR; keyless for discovery, sample diffs, pricing, and free email monitor creation).
2. **Local MIT stdio MCP wrapper (this repo)**: Run `node src/server.mjs` or `python3 python/railwatch_mcp.py` for stdio-only MCP hosts, offline Top 10 vertical & Tier-1 river discovery (`list_top10_verticals`), n8n/Make workflow export (`get_workflow_template`), and local HMAC-SHA256 webhook verification (`verify_webhook_signature`).

## Tools exposed (13 tools)

| Tool | Auth required | What it does |
| --- | --- | --- |
| `search` | None | Search all live RailWatch verticals, open datasets, and 1688 factory diff events |
| `fetch` | None | Fetch structured specification, sample diffs, and canonical URL for a `search` result ID |
| `list_monitor_verticals` | None | List all configured RailWatch change monitors with slugs, URLs, and tracked fields |
| `get_vertical_details` | None | Inspect tracked fields, polling intervals, and sample diffs for any vertical slug |
| `get_1688_sample_alerts` | None | Return structured 1688 wholesale factory price-drop, MOQ, and restock diff samples |
| `get_pricing_plans` | None | Return live RailWatch pricing tiers, annual 20% discounts, intervals, and channels |
| `create_free_monitor` | None | Create a live Free Trial watch ($0/mo, 3 watches, 6h interval, Email alerts, no card) |
| `verify_webhook_signature` | None (local) | Constant-time HMAC-SHA256 verification for `X-RailWatch-Signature` headers |
| `list_top10_verticals` | None (local) | Return the Top 10 GSC-ranked `vertical_micro_saas` monitors with Tier-1 river attachments (filterable by `river`) |
| `get_workflow_template` | None (local) | Return a verified import-ready `n8n` workflow JSON or `make` blueprint JSON for any Top 10 vertical slug |
| `list_my_monitors` | OAuth 2.1 (`RAILWATCH_ACCESS_TOKEN`) | List your active RailWatch watches and delivery channels |
| `get_recent_alerts` | OAuth 2.1 (`RAILWATCH_ACCESS_TOKEN`) | Fetch recent field-level change events from your watches |
| `pause_my_monitor` | OAuth 2.1 (`RAILWATCH_ACCESS_TOKEN`) | Pause or resume a watch by `watch_id` |

## Top 10 GSC-Ranked Vertical Micro-SaaS Monitors

| # | Slug | Vertical | Tracked Fields | Direct URL |
| --- | --- | --- | --- | --- |
| 1 | `arbeitsagentur-jobs-saas` | Arbeitsagentur Jobs Alert SaaS | `title, department, location, salary_max, url` | https://alerts.listingrail.com/monitors/arbeitsagentur-jobs-saas/ |
| 2 | `aliexpress-product-saas` | AliExpress Product Alert SaaS | `price, originalPrice, discountPercent, totalStock, available, url` | https://alerts.listingrail.com/monitors/aliexpress-product-saas/ |
| 3 | `relocate-me-jobs-saas` | Relocate.me Jobs Alert SaaS | `title, department, location, salary_max, url` | https://alerts.listingrail.com/monitors/relocate-me-jobs-saas/ |
| 4 | `instagram-post-scraper3-saas` | Instagram Single-Post Change Alerts | `shortcode, caption, like_count, comment_count, owner_username, url` | https://alerts.listingrail.com/monitors/instagram-post-scraper3-saas/ |
| 5 | `facebook-profile-saas` | Facebook Profile Alert SaaS | `status, title, updated_at, url` | https://alerts.listingrail.com/monitors/facebook-profile-saas/ |
| 6 | `meta-ad-library-saas` | Meta Ad Library Alert SaaS | `status, title, updated_at, url` | https://alerts.listingrail.com/monitors/meta-ad-library-saas/ |
| 7 | `airbnb-search-saas` | Airbnb Price Alert SaaS | `total_price, currency, price_display, rating, review_count, url` | https://alerts.listingrail.com/monitors/airbnb-search-saas/ |
| 8 | `job-search-api-indeed-linkedin-reed-seek-and` | Job Search API Alert SaaS | `job_id, title, department, location, salary_min, salary_max, url` | https://alerts.listingrail.com/monitors/job-search-api-indeed-linkedin-reed-seek-and/ |
| 9 | `real-estate-agent-lead-saas` | Real Estate Agent & Agency Lead Alert SaaS | `name, listing_type, primary_email, phone, lead_score, url` | https://alerts.listingrail.com/monitors/real-estate-agent-lead-saas/ |
| 10 | `instagram-posts-saas` | Instagram Profile Feed Alerts | `shortcode, caption, like_count, comment_count, owner_username, url` | https://alerts.listingrail.com/monitors/instagram-posts-saas/ |

## Quickstart

### Node.js (zero dependencies, Node 18+)
```bash
git clone https://github.com/benthepythondev00/railwatch-mcp-kit.git
cd railwatch-mcp-kit
npm test
node src/server.mjs
```

### Python (zero dependencies, Python 3.10+)
```bash
python3 -m unittest discover -s tests -v
python3 python/railwatch_mcp.py
```

## Client configuration files

Copy-paste configs for 8 AI clients live under [`configs/`](configs/):
- Claude Desktop: [`configs/claude-desktop.json`](configs/claude-desktop.json)
- Claude Code: [`configs/claude-code.md`](configs/claude-code.md)
- Cursor: [`configs/cursor.mcp.json`](configs/cursor.mcp.json)
- Windsurf: [`configs/windsurf.mcp.json`](configs/windsurf.mcp.json)
- VS Code: [`configs/vscode.mcp.json`](configs/vscode.mcp.json)
- Codex CLI: [`configs/codex-cli.toml`](configs/codex-cli.toml)
- OpenAI Agents SDK: [`configs/openai-agents-sdk.py`](configs/openai-agents-sdk.py)
- ChatGPT Responses API: [`configs/chatgpt-responses-api.json`](configs/chatgpt-responses-api.json)

## Related resources

- **Ready-to-import n8n & Make.com workflow templates**: https://github.com/benthepythondev00/railwatch-n8n-make-templates
- **Tier-1 Buyer River Matrix**: [`data/tier1-rivers.json`](data/tier1-rivers.json)
- **MCP Registry manifest**: [`server.json`](server.json)
- **Glama directory manifest**: [`glama.json`](glama.json)
- **Live MCP docs**: https://alerts.listingrail.com/mcp/

## License

MIT License — see [`LICENSE`](LICENSE).
