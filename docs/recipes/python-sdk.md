# Recipe: Python SDK

Connect to ProjectOS from Python using the official MCP SDK.

## Install

```bash
pip install mcp
```

## Usage with API Key

```python
import asyncio
from mcp.client.streamable_http import streamablehttp_client
from mcp.client.session import ClientSession

async def main():
    headers = {"Authorization": "Bearer projectos_pat_YOUR_KEY_HERE"}

    async with streamablehttp_client(
        "https://your-projectos.com/mcp",
        headers=headers,
    ) as (read, write, _):
        async with ClientSession(read, write) as session:
            await session.initialize()

            # List available tools
            tools = await session.list_tools()
            for tool in tools.tools:
                print(f"  {tool.name}: {tool.description}")

            # Call a tool
            result = await session.call_tool(
                "post_message",
                arguments={
                    "project_id": "YOUR_PROJECT_UUID",
                    "channel": "general",
                    "content": "Hello from Python automation!",
                },
            )
            print(result)

asyncio.run(main())
```

## Usage with OAuth

```python
# After completing OAuth flow and obtaining access_token:
headers = {"Authorization": "Bearer pos_at_YOUR_ACCESS_TOKEN"}

# Same usage as above, just different token
```

## Automation Examples

- Scheduled KPI recording (cron job)
- CI/CD pipeline integration (post task updates)
- Custom monitoring (record measurements)
