"""OpenAI Agents SDK example connecting to RailWatch's hosted Streamable HTTP MCP server."""
from agents import Agent
from agents.mcp import MCPServerStreamableHttp

railwatch_mcp = MCPServerStreamableHttp(
    name="RailWatch Change Monitors",
    params={"url": "https://alerts.listingrail.com/mcp"},
)

agent = Agent(
    name="Change Monitor Analyst",
    instructions="Use RailWatch MCP tools to inspect field-level change monitors and sample diffs.",
    mcp_servers=[railwatch_mcp],
)
