/**
 * Registers Serqo MCP tools onto an `McpServer` instance.
 *
 * Exposes four documented public API tools (`serqo_search`, `serqo_autocomplete`,
 * `serqo_trends`, `serqo_account`) with Zod input validation and structured JSON
 * responses.
 */
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { SerqoApiError, type SerqoClient } from './client.js';

function okResult(data: unknown) {
  return {
    content: [{ type: 'text' as const, text: JSON.stringify(data, null, 2) }],
  };
}

function errorResult(err: unknown) {
  const payload = err instanceof SerqoApiError
    ? { error: { code: err.code, message: err.message, status: err.status } }
    : { error: { code: 'TOOL_ERROR', message: err instanceof Error ? err.message : String(err) } };
  return {
    isError: true,
    content: [{ type: 'text' as const, text: JSON.stringify(payload, null, 2) }],
  };
}

/** Register all Serqo search, autocomplete, trends, and account tools. */
export function registerSerqoTools(server: McpServer, client: SerqoClient): void {
  server.tool(
    'serqo_search',
    'Run a real-time Google or Bing search and return structured JSON results (organic results, snippets, knowledge graph, related questions, news, images, or videos).',
    {
      q: z.string().min(1).describe('Search query string'),
      engine: z.enum(['google', 'bing']).optional().describe('Search engine (default: google)'),
      type: z.enum(['web', 'images', 'videos', 'news']).optional().describe('Search vertical (default: web)'),
      gl: z.string().regex(/^[a-z]{2}$/).optional().describe('Two-letter lowercase country code, e.g. us, gb, de'),
      hl: z.string().min(2).max(16).optional().describe('Interface language code, e.g. en, zh-CN, de'),
      start: z.number().int().min(0).max(1000000).optional().describe('Pagination offset (default: 0)'),
      safe: z.enum(['off', 'active']).optional().describe('SafeSearch filter'),
      tbs: z.string().optional().describe('Time filter, e.g. qdr:d (past 24h), qdr:w (past week), qdr:m (past month)'),
      mode: z.enum(['auto', 'fast', 'rich']).optional().describe('Latency/depth tier: auto, fast, or rich'),
    },
    async (args) => {
      try {
        return okResult(await client.search(args));
      } catch (err) {
        return errorResult(err);
      }
    },
  );

  server.tool(
    'serqo_autocomplete',
    'Get Google Autocomplete keyword suggestions with optional multi-round expansion strategies (questions, prepositions, intent, alphabet, seo_matrix, deep).',
    {
      query: z.string().min(1).describe('Seed keyword or phrase'),
      gl: z.string().regex(/^[a-z]{2}$/i).optional().describe('Two-letter country code, e.g. us'),
      hl: z.string().min(2).max(16).optional().describe('Language code, e.g. en'),
      strategy: z
        .enum(['normal', 'direct', 'questions', 'prepositions', 'intent', 'alphabet', 'seo_matrix', 'deep'])
        .optional()
        .describe('Expansion strategy (default: normal)'),
      depth: z.number().int().min(1).max(3).optional().describe('Expansion depth 1..3 (default: 1)'),
      limit: z.number().int().min(1).max(1000).optional().describe('Maximum suggestions to return'),
    },
    async (args) => {
      try {
        return okResult(await client.autocomplete(args));
      } catch (err) {
        return errorResult(err);
      }
    },
  );

  server.tool(
    'serqo_trends',
    'Fetch real-time Google Trends topics by country, category, and time window.',
    {
      geo: z.string().min(2).max(4).optional().describe('Two-letter country code, e.g. US, GB, DE (default: US)'),
      category: z.string().optional().describe('Google Trends category: All, Autos and Vehicles, Beauty and Fashion, Business and Finance, Entertainment, Food and Drink, Games, Health, Hobbies and Leisure, Jobs and Education, Law and Government, Other, Pets and Animals, Politics, Science, Shopping, Sports, Technology, Travel and Transportation, or Climate'),
      period: z.enum(['4h', '24h', '48h', '7d']).optional().describe('Time window (default: 24h)'),
      sort: z.enum(['search-volume', 'growth', 'recency', 'title']).optional().describe('Sort order'),
      limit: z.number().int().min(1).max(500).optional().describe('Maximum trending topics to return'),
    },
    async (args) => {
      try {
        return okResult(await client.trends(args));
      } catch (err) {
        return errorResult(err);
      }
    },
  );

  server.tool(
    'serqo_account',
    'Check the current Serqo account plan, rate limits, and remaining search credits.',
    {},
    async () => {
      try {
        return okResult(await client.me());
      } catch (err) {
        return errorResult(err);
      }
    },
  );
}
