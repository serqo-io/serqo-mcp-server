/**
 * Unit and stdio integration tests for `serqo-mcp-server`.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SerqoClient, SerqoApiError } from '../dist/client.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST_ENTRY = path.resolve(__dirname, '../dist/index.js');

function startMockApi() {
  const requests: Array<{ method: string; url: string; apiKey: string | undefined; body: unknown }> = [];
  const server = http.createServer(async (req, res) => {
    const chunks: Buffer[] = [];
    for await (const c of req) chunks.push(c as Buffer);
    const raw = Buffer.concat(chunks).toString('utf8');
    const body = raw ? JSON.parse(raw) : null;
    requests.push({
      method: req.method ?? 'GET',
      url: req.url ?? '/',
      apiKey: req.headers['x-api-key'] as string | undefined,
      body,
    });

    res.setHeader('content-type', 'application/json');
    if (body && body.q === 'trigger-error') {
      res.statusCode = 400;
      res.end(JSON.stringify({
        success: false,
        error: { code: 'INVALID_PARAM', message: 'Parameter "q" is invalid' },
      }));
      return;
    }
    res.statusCode = 200;
    res.end(JSON.stringify({
      success: true,
      requestId: 'req_mock_1',
      data: { ok: true, path: req.url, query: body?.q ?? body?.query ?? null },
    }));
  });

  return new Promise<{ server: http.Server; baseUrl: string; requests: typeof requests }>((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      if (!addr || typeof addr === 'string') throw new Error('Invalid server address');
      resolve({ server, baseUrl: `http://127.0.0.1:${addr.port}`, requests });
    });
  });
}

function runMcpSession(env: Record<string, string>, messages: unknown[]): Promise<Array<Record<string, unknown>>> {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [DIST_ENTRY], {
      env: { ...process.env, ...env },
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    const out: Array<Record<string, unknown>> = [];
    let buf = '';
    let errBuf = '';

    child.stdout.on('data', (chunk) => {
      buf += chunk.toString('utf8');
      const lines = buf.split('\n');
      buf = lines.pop() ?? '';
      for (const line of lines) {
        const trimmed = line.trim();
        if (trimmed) out.push(JSON.parse(trimmed) as Record<string, unknown>);
      }
    });
    child.stderr.on('data', (c) => { errBuf += c.toString('utf8'); });
    child.on('error', reject);

    for (const msg of messages) {
      child.stdin.write(JSON.stringify(msg) + '\n');
    }

    const deadline = setTimeout(() => {
      child.kill();
      reject(new Error(`MCP session timeout. stderr=${errBuf} received=${JSON.stringify(out)}`));
    }, 5000);

    const checkDone = setInterval(() => {
      const expectedResponses = messages.filter((m) => (m as { id?: unknown }).id !== undefined).length;
      if (out.length >= expectedResponses) {
        clearInterval(checkDone);
        clearTimeout(deadline);
        child.kill();
        resolve(out);
      }
    }, 20);
  });
}

test('SerqoClient calls all four endpoints with x-api-key and normalizes errors', async () => {
  const { server, baseUrl, requests } = await startMockApi();
  try {
    const client = new SerqoClient({ apiKey: 'sk_test_123', baseUrl });
    await client.search({ q: 'coffee', gl: 'us', hl: 'en', mode: 'fast' });
    await client.autocomplete({ query: 'coffee', strategy: 'questions', depth: 1 });
    await client.trends({ geo: 'US', period: '24h' });
    await client.me();

    assert.deepEqual(requests.map((r) => `${r.method} ${r.url}`), [
      'POST /v1/search',
      'POST /v1/autocomplete',
      'POST /v1/trends',
      'GET /v1/me',
    ]);
    assert.ok(requests.every((r) => r.apiKey === 'sk_test_123'));

    await assert.rejects(
      () => client.search({ q: 'trigger-error' }),
      (err: unknown) => err instanceof SerqoApiError && err.code === 'INVALID_PARAM' && err.status === 400,
    );

    const missing = new SerqoClient({ apiKey: '', baseUrl });
    await assert.rejects(
      () => missing.me(),
      (err: unknown) => err instanceof SerqoApiError && err.code === 'MISSING_API_KEY',
    );
  } finally {
    server.close();
  }
});

test('MCP stdio server lists tools without SERQO_API_KEY and executes serqo_search when configured', async () => {
  const noKeyResponses = await runMcpSession({ SERQO_API_KEY: '' }, [
    { jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2024-11-05', capabilities: {}, clientInfo: { name: 'test', version: '1.0' } } },
    { jsonrpc: '2.0', method: 'notifications/initialized' },
    { jsonrpc: '2.0', id: 2, method: 'tools/list', params: {} },
    { jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'serqo_account', arguments: {} } },
  ]);

  const listRes = noKeyResponses.find((r) => r.id === 2) as { result?: { tools?: Array<{ name: string }> } };
  const toolNames = (listRes?.result?.tools ?? []).map((t) => t.name).sort();
  assert.deepEqual(toolNames, ['serqo_account', 'serqo_autocomplete', 'serqo_search', 'serqo_trends']);

  const noKeyCall = noKeyResponses.find((r) => r.id === 3) as { result?: { isError?: boolean; content?: Array<{ text: string }> } };
  assert.equal(noKeyCall?.result?.isError, true);
  assert.match(noKeyCall?.result?.content?.[0]?.text ?? '', /MISSING_API_KEY/);

  const { server, baseUrl } = await startMockApi();
  try {
    const okResponses = await runMcpSession(
      { SERQO_API_KEY: 'sk_live_mock', SERQO_API_BASE_URL: baseUrl },
      [
        { jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2024-11-05', capabilities: {}, clientInfo: { name: 'test', version: '1.0' } } },
        { jsonrpc: '2.0', method: 'notifications/initialized' },
        { jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name: 'serqo_search', arguments: { q: 'serp api', gl: 'us' } } },
      ],
    );
    const callRes = okResponses.find((r) => r.id === 2) as { result?: { isError?: boolean; content?: Array<{ text: string }> } };
    assert.equal(callRes?.result?.isError, undefined);
    const parsed = JSON.parse(callRes?.result?.content?.[0]?.text ?? '{}') as { ok?: boolean; query?: string };
    assert.equal(parsed.ok, true);
    assert.equal(parsed.query, 'serp api');
  } finally {
    server.close();
  }
});
