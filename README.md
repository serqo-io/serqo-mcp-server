# serqo-mcp-server

Official [Model Context Protocol (MCP)](https://modelcontextprotocol.io/?utm_source=github&utm_medium=readme&utm_campaign=mcp-server) server for the [Serqo](https://serqo.io/?utm_source=github&utm_medium=readme&utm_campaign=mcp-server) Google and Bing SERP API.

It gives MCP-compatible assistants and coding tools access to structured web, news, image, and video search, autocomplete suggestions, Google Trends topics, and account usage. This package uses **stdio transport only**. It does not expose an HTTP or SSE server.

## Requirements

- Node.js 18 or later
- A Serqo API key from [serqo.io/console/keys](https://serqo.io/console/keys?utm_source=github&utm_medium=readme&utm_campaign=mcp-server)

The npm package includes its compiled `dist` directory. Most users should run it with `npx`; a local build is not required.

## Installation

Create an API key, then add the following server entry to your MCP client. Replace the placeholder with the key; do not commit a real key to a repository.

### Claude Desktop

Add this entry to the `mcpServers` object in Claude Desktop's configuration file:

```json
{
  "serqo": {
    "command": "npx",
    "args": ["-y", "serqo-mcp-server"],
    "env": {
      "SERQO_API_KEY": "YOUR_SERQO_API_KEY"
    }
  }
}
```

### Claude Code

```bash
claude mcp add serqo -e SERQO_API_KEY=YOUR_SERQO_API_KEY -- npx -y serqo-mcp-server
```

### Cursor

Add this server to Cursor's MCP configuration (`.cursor/mcp.json` or the equivalent settings UI):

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

### Windsurf

Add the same server object to Windsurf's MCP configuration:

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

### Cline

In Cline, open **MCP Servers**, choose **Configure**, and add this entry to the local MCP settings JSON:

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

### VS Code / GitHub Copilot

For VS Code MCP support, add a `.vscode/mcp.json` file to your workspace or user configuration:

```json
{
  "servers": {
    "serqo": {
      "type": "stdio",
      "command": "npx",
      "args": ["-y", "serqo-mcp-server"],
      "env": {
        "SERQO_API_KEY": "${input:serqoApiKey}"
      }
    }
  },
  "inputs": [
    {
      "type": "promptString",
      "id": "serqoApiKey",
      "description": "Serqo API key",
      "password": true
    }
  ]
}
```

The `servers`/`inputs` format is for VS Code's MCP configuration. GitHub Copilot uses the MCP servers configured by the VS Code host; it does not require a separate Serqo command.

### Other MCP clients

Any client that supports local stdio servers can use:

```text
Command: npx
Arguments: -y serqo-mcp-server
Environment: SERQO_API_KEY=YOUR_SERQO_API_KEY
```

## Glama

Serqo is published in the [Glama MCP registry](https://glama.ai/mcp/servers/serqo-io/serqo-mcp-server?utm_source=glama&utm_medium=registry&utm_campaign=mcp-server). Use Glama's **Deploy Server** flow or copy the client configuration shown there. The server still requires a Serqo API key for tool calls.

## Tools

All tool results are JSON text. Successful calls return the API's `data` object, not the outer `{ success, requestId, data, meta }` envelope. Failed calls are marked as MCP errors and return a stable error object.

### `serqo_search`

Runs a real-time Google or Bing search. Search features such as knowledge panels, related questions, news, images, or videos are returned only when the selected engine and query provide them.

Endpoint: `POST /v1/search`

| Parameter | Required | Values / limits | Default |
| :--- | :--- | :--- | :--- |
| `q` | Yes | Search query string | — |
| `engine` | No | `google` or `bing` | `google` |
| `type` | No | `web`, `images`, `videos`, or `news` | `web` |
| `gl` | No | Two lowercase letters, such as `us`, `gb`, or `de` | — |
| `hl` | No | Language code, 2–16 characters | — |
| `start` | No | Non-negative integer, up to 1,000,000 | `0` |
| `safe` | No | `off` or `active` | — |
| `tbs` | No | Time filter, such as `qdr:d`, `qdr:w`, or `qdr:m` | — |
| `mode` | No | `auto`, `fast`, or `rich` | `auto` |

Example input:

```json
{
  "q": "typescript fetch example",
  "engine": "google",
  "type": "web",
  "gl": "us",
  "hl": "en",
  "start": 0
}
```

### `serqo_autocomplete`

Gets Google Autocomplete suggestions and optionally expands a seed query.

Endpoint: `POST /v1/autocomplete`

| Parameter | Required | Values / limits | Default |
| :--- | :--- | :--- | :--- |
| `query` | Yes | Seed keyword or phrase | — |
| `gl` | No | Two letters | — |
| `hl` | No | Language code, 2–16 characters | — |
| `strategy` | No | `normal`, `direct`, `questions`, `prepositions`, `intent`, `alphabet`, `seo_matrix`, or `deep` | `normal` |
| `depth` | No | Integer 1–3 | `1` |
| `limit` | No | Integer 1–1000 | — |

### `serqo_trends`

Fetches Google Trends topics for a country and time window.

Endpoint: `POST /v1/trends`

| Parameter | Required | Values / limits | Default |
| :--- | :--- | :--- | :--- |
| `geo` | No | 2–4 characters | `US` |
| `category` | No | `All`, `Autos and Vehicles`, `Beauty and Fashion`, `Business and Finance`, `Entertainment`, `Food and Drink`, `Games`, `Health`, `Hobbies and Leisure`, `Jobs and Education`, `Law and Government`, `Other`, `Pets and Animals`, `Politics`, `Science`, `Shopping`, `Sports`, `Technology`, `Travel and Transportation`, or `Climate` | — |
| `period` | No | `4h`, `24h`, `48h`, or `7d` | `24h` |
| `sort` | No | `search-volume`, `growth`, `recency`, or `title` | — |
| `limit` | No | Integer 1–500 | — |

### `serqo_account`

Returns the current account plan, rate limits, and remaining search credits.

Endpoint: `GET /v1/me`

No input parameters.

## Environment variables

| Variable | Required | Default | Description |
| :--- | :--- | :--- | :--- |
| `SERQO_API_KEY` | Yes for tool calls | — | API key from [serqo.io/console/keys](https://serqo.io/console/keys?utm_source=github&utm_medium=readme&utm_campaign=mcp-server). The server can start without it so an MCP client can discover its tools, but calls fail until it is configured. |

## Errors and troubleshooting

| Error | Meaning | Action |
| :--- | :--- | :--- |
| Invalid tool input, `BAD_REQUEST`, `INVALID_PARAM` | A required value, enum, or range is invalid | Check the tool schema and input values. |
| `MISSING_API_KEY`, `INVALID_API_KEY`, `KEY_REVOKED`, `FORBIDDEN` | The key is missing, invalid, revoked, or not permitted | Check the key and its account permissions. |
| `INSUFFICIENT_CREDITS`, `PLAN_LIMIT_EXCEEDED`, `QUOTA_EXCEEDED` | Credits, plan limits, or request frequency are exhausted | Check `serqo_account`; wait and retry for rate limits. |
| `TIMEOUT`, `NETWORK_ERROR` | The request timed out or the API could not be reached | Check network access and retry. The default timeout is 20 seconds. |
| `INVALID_RESPONSE` | The API returned an unexpected response | Retry; if it persists, report the error code. |
| `5xx`, `UPSTREAM_ERROR`, `ENGINE_BLOCKED` | A temporary service or upstream failure | Retry later and include the error code if it continues. |

If the server does not start, check that Node.js 18+ and `npx` are available, the client configuration is valid, and the client was restarted after changing it.

## Security

Treat `SERQO_API_KEY` like a password. Keep it in the MCP client's protected environment configuration, never commit it to Git, paste it into public issues or screenshots, or expose it in client-side code. If it is disclosed, revoke it and create a new key at [serqo.io/console/keys](https://serqo.io/console/keys?utm_source=github&utm_medium=readme&utm_campaign=mcp-server).

## Links

- Glama: [serqo-mcp-server](https://glama.ai/mcp/servers/serqo-io/serqo-mcp-server?utm_source=glama&utm_medium=registry&utm_campaign=mcp-server)
- npm: [serqo-mcp-server](https://www.npmjs.com/package/serqo-mcp-server?utm_source=npm&utm_medium=package&utm_campaign=mcp-server)
- Source: [github.com/serqo-io/serqo-mcp-server](https://github.com/serqo-io/serqo-mcp-server?utm_source=github&utm_medium=repository&utm_campaign=mcp-server)
- Issues: [GitHub Issues](https://github.com/serqo-io/serqo-mcp-server/issues?utm_source=github&utm_medium=repository&utm_campaign=mcp-server)
- Documentation: [serqo.io/docs](https://serqo.io/docs?utm_source=github&utm_medium=readme&utm_campaign=mcp-server)
- Live API benchmarks: [serqo.io/benchmarks](https://serqo.io/benchmarks?utm_source=github&utm_medium=readme&utm_campaign=mcp-server)
- Console and API keys: [serqo.io/console/keys](https://serqo.io/console/keys?utm_source=github&utm_medium=readme&utm_campaign=mcp-server)

## License

[MIT](./LICENSE)
