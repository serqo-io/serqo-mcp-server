# serqo-mcp-server

Official Model Context Protocol (MCP) server for the [Serqo](https://serqo.io) Google & Bing SERP API.

Gives AI assistants and coding agents (Claude Desktop, Claude Code, Cursor, Windsurf, and custom MCP clients) real-time access to structured web search, news, images, videos, keyword autocomplete, and trending topics.

## Quick start

1. Create an API key at [serqo.io/console/keys](https://serqo.io/console/keys) (new accounts include free test credits).
2. Add `serqo-mcp-server` to your MCP client configuration:

### Claude Desktop / Cursor / Windsurf

```json
{
  "mcpServers": {
    "serqo": {
      "command": "npx",
      "args": ["-y", "serqo-mcp-server"],
      "env": {
        "SERQO_API_KEY": "YOUR_SERQO_API_KEY"
      }
    }
  }
}
```

### Claude Code

```bash
claude mcp add serqo -e SERQO_API_KEY=YOUR_SERQO_API_KEY -- npx -y serqo-mcp-server
```

## Tools

| Tool | Endpoint | Description |
| :--- | :--- | :--- |
| `serqo_search` | `POST /v1/search` | Live Google or Bing search (`web`, `images`, `videos`, `news`) with `gl`, `hl`, `start`, `safe`, `tbs`, and `mode` (`auto`, `fast`, `rich`). |
| `serqo_autocomplete` | `POST /v1/autocomplete` | Google Autocomplete keyword suggestions with optional multi-round expansion (`questions`, `prepositions`, `intent`, `alphabet`, `seo_matrix`, `deep`). |
| `serqo_trends` | `POST /v1/trends` | Real-time Google Trends topics filtered by `geo`, `category`, `period` (`4h`, `24h`, `48h`, `7d`), and `sort`. |
| `serqo_account` | `GET /v1/me` | Check current plan, rate limits, and remaining search credits. |

## Environment variables

| Variable | Required | Default | Description |
| :--- | :--- | :--- | :--- |
| `SERQO_API_KEY` | Yes (for tool calls) | — | API key from [serqo.io/console/keys](https://serqo.io/console/keys). |
| `SERQO_API_BASE_URL` | No | `https://api.serqo.io` | Override API base URL if needed. |

## Links

- Documentation: [serqo.io/docs](https://serqo.io/docs)
- Live API benchmarks: [serqo.io/benchmarks](https://serqo.io/benchmarks)
- Console & API keys: [serqo.io/console/keys](https://serqo.io/console/keys)

## License

MIT
