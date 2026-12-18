/**
 * HTTP client for the Serqo public API (`https://api.serqo.io`).
 *
 * Wraps Node's built-in `fetch` with a bounded timeout and normalized error
 * messages without logging or leaking API keys.
 */

export const DEFAULT_BASE_URL = 'https://api.serqo.io';
const DEFAULT_TIMEOUT_MS = 20_000;

export interface SerqoClientOptions {
  apiKey?: string;
  baseUrl?: string;
  timeoutMs?: number;
}

export interface SearchInput {
  q: string;
  engine?: 'google' | 'bing';
  type?: 'web' | 'images' | 'videos' | 'news';
  gl?: string;
  hl?: string;
  start?: number;
  safe?: 'off' | 'active';
  tbs?: string;
  mode?: 'fast' | 'rich' | 'auto';
}

export interface AutocompleteInput {
  query: string;
  gl?: string;
  hl?: string;
  strategy?: 'normal' | 'direct' | 'questions' | 'prepositions' | 'intent' | 'alphabet' | 'seo_matrix' | 'deep';
  depth?: number;
  limit?: number;
}

export interface TrendsInput {
  geo?: string;
  category?: string;
  period?: '4h' | '24h' | '48h' | '7d';
  sort?: 'search-volume' | 'growth' | 'recency' | 'title';
  limit?: number;
}

export class SerqoApiError extends Error {
  readonly code: string;
  readonly status: number;

  constructor(code: string, message: string, status: number) {
    super(message);
    this.name = 'SerqoApiError';
    this.code = code;
    this.status = status;
  }
}

export class SerqoClient {
  private readonly apiKey: string;
  private readonly baseUrl: string;
  private readonly timeoutMs: number;

  constructor(options: SerqoClientOptions = {}) {
    this.apiKey = (options.apiKey ?? process.env.SERQO_API_KEY ?? '').trim();
    // Keep the public MCP configuration limited to the API key; baseUrl remains
    // an internal constructor option so tests can use a local mock server.
    const rawBase = (options.baseUrl ?? DEFAULT_BASE_URL).trim();
    this.baseUrl = rawBase.replace(/\/+$/, '');
    this.timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  }

  hasApiKey(): boolean {
    return this.apiKey.length > 0;
  }

  private async request(path: string, init: RequestInit = {}): Promise<unknown> {
    if (!this.apiKey) {
      throw new SerqoApiError(
        'MISSING_API_KEY',
        'SERQO_API_KEY is not set. Create an API key at https://serqo.io/console/keys and pass it via the SERQO_API_KEY environment variable.',
        401,
      );
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const response = await fetch(`${this.baseUrl}${path}`, {
        ...init,
        signal: controller.signal,
        headers: {
          'content-type': 'application/json',
          'x-api-key': this.apiKey,
          ...(init.headers ?? {}),
        },
      });

      const text = await response.text();
      let payload: Record<string, unknown> | null = null;
      if (text) {
        try {
          payload = JSON.parse(text) as Record<string, unknown>;
        } catch {
          throw new SerqoApiError(
            'INVALID_RESPONSE',
            `Serqo API returned non-JSON response (HTTP ${response.status})`,
            response.status,
          );
        }
      }

      if (!response.ok || (payload && payload.success === false)) {
        const errObj = (payload?.error ?? {}) as Record<string, unknown>;
        const code = typeof errObj.code === 'string' ? errObj.code : `HTTP_${response.status}`;
        const message = typeof errObj.message === 'string'
          ? errObj.message
          : `Request failed with HTTP ${response.status}`;
        throw new SerqoApiError(code, message, response.status);
      }

      return payload?.data ?? payload;
    } catch (err) {
      if (err instanceof SerqoApiError) throw err;
      if (err instanceof Error && err.name === 'AbortError') {
        throw new SerqoApiError('TIMEOUT', `Request timed out after ${this.timeoutMs}ms`, 504);
      }
      throw new SerqoApiError(
        'NETWORK_ERROR',
        err instanceof Error ? err.message : 'Network request failed',
        502,
      );
    } finally {
      clearTimeout(timer);
    }
  }

  /** Run a live Google or Bing search (`POST /v1/search`). */
  search(input: SearchInput): Promise<unknown> {
    return this.request('/v1/search', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  }

  /** Expand keyword suggestions (`POST /v1/autocomplete`). */
  autocomplete(input: AutocompleteInput): Promise<unknown> {
    return this.request('/v1/autocomplete', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  }

  /** Fetch real-time trending topics (`POST /v1/trends`). */
  trends(input: TrendsInput = {}): Promise<unknown> {
    return this.request('/v1/trends', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  }

  /** Inspect account plan and remaining credits (`GET /v1/me`). */
  me(): Promise<unknown> {
    return this.request('/v1/me', { method: 'GET' });
  }
}
