# Claude Code setup

Add RailWatch's hosted Streamable HTTP MCP server directly (zero local install):

```bash
claude mcp add --transport http railwatch https://alerts.listingrail.com/mcp
```

Or run the local MIT stdio wrapper (includes local `verify_webhook_signature` helper):

```bash
git clone https://github.com/benthepythondev00/railwatch-mcp-kit.git
claude mcp add railwatch -- node "$PWD/railwatch-mcp-kit/src/server.mjs"
```
