#!/usr/bin/env node
/**
 * Stdio entrypoint for `serqo-mcp-server`.
 *
 * Starts cleanly even if `SERQO_API_KEY` is unset so MCP registries and clients
 * can inspect `tools/list`; tool calls return a clear `MISSING_API_KEY` error
 * until `SERQO_API_KEY` is configured.
 */
import { realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { SerqoClient } from './client.js';
import { registerSerqoTools } from './tools.js';

export function createSerqoMcpServer(client = new SerqoClient()): McpServer {
  const server = new McpServer({
    name: 'serqo-mcp-server',
    version: '0.1.0',
  });
  registerSerqoTools(server, client);
  return server;
}

async function main(): Promise<void> {
  const server = createSerqoMcpServer();
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

const isDirectRun = (() => {
  if (!process.argv[1]) return false;
  try {
    return realpathSync(process.argv[1]) === fileURLToPath(import.meta.url);
  } catch {
    return false;
  }
})();

if (isDirectRun) {
  main().catch((err) => {
    console.error('serqo-mcp-server fatal error:', err instanceof Error ? err.message : String(err));
    process.exit(1);
  });
}
