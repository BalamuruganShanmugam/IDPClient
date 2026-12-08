// S-004R Review HTTP helper (WP-CS004R-02).
// Lock D08: this is a review-specific helper added NEXT TO services/apiClient.requestJson.
// requestJson is PROTECTED and unchanged. Never import this from services/apiClient.
import { buildApiUrl } from '@/services/apiRoutes';
import { authorizationHeader, reportUnauthorized } from '@/services/httpBase';
//
// Server contract (S-004R spec v2.0 §21): base /api/v1, bearer JWT, camelCase JSON,
// PascalCase enum strings, responses application/json or application/problem+json,
// ETag on workspace GET + draft POST (opaque base64 rowVersion; quotes stripped).
// Mutations send rowVersion IN THE BODY — If-Match is never sent (Lock §12).

export type ProblemDetailsError = {
  type: string;
  title: string;
  status: number;
  detail?: string;
  instance?: string;
  correlationId?: string;
  errors?: Array<{ field: string; message: string; code: string }>;
  lockedBy?: string;
  expiresAt?: string;
  currentStatus?: string;
  /** Validation rules that blocked an approval (422 ValidationRulesFailed). */
  ruleIssues?: Array<{ fieldName: string; ruleId: string; code: string; severity: string; message: string }>;
};

function stripQuotes(value: string | null): string | null {
  return value ? value.replace(/^"|"$/g, '') : null;
}

export function newCorrelationId(): string {
  const c = globalThis.crypto as Crypto | undefined;
  if (c?.randomUUID) return c.randomUUID();
  return `corr-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
}

export class ReviewApiError extends Error {
  readonly status: number;
  readonly problem?: ProblemDetailsError;
  readonly correlationId?: string;

  constructor(status: number, problem: ProblemDetailsError | undefined, correlationId: string | undefined) {
    super(problem?.title || `Review API request failed (${status})`);
    this.name = 'ReviewApiError';
    this.status = status;
    this.problem = problem;
    this.correlationId = problem?.correlationId ?? correlationId;
  }
}

/** Parse a ProblemDetails body; tolerant of missing/malformed fields (Lock P7 policy). */
export function parseProblemDetails(payload: unknown): ProblemDetailsError | undefined {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return undefined;
  const p = payload as Record<string, unknown>;
  return {
    type: typeof p.type === 'string' ? p.type : 'unknown',
    title: typeof p.title === 'string' ? p.title : 'Request failed',
    status: typeof p.status === 'number' ? p.status : 0,
    detail: typeof p.detail === 'string' ? p.detail : undefined,
    instance: typeof p.instance === 'string' ? p.instance : undefined,
    correlationId: typeof p.correlationId === 'string' ? p.correlationId : undefined,
    errors: Array.isArray(p.errors)
      ? p.errors
          .filter((e): e is Record<string, unknown> => !!e && typeof e === 'object')
          .map((e) => ({
            field: String(e.field ?? ''),
            message: String(e.message ?? ''),
            code: String(e.code ?? ''),
          }))
      : undefined,
    ruleIssues: Array.isArray(p.ruleIssues) ? (p.ruleIssues as ProblemDetailsError['ruleIssues']) : undefined,
    lockedBy: typeof p.lockedBy === 'string' ? p.lockedBy : undefined,
    expiresAt: typeof p.expiresAt === 'string' ? p.expiresAt : undefined,
    currentStatus: typeof p.currentStatus === 'string' ? p.currentStatus : undefined,
  };
}

export type ReviewRequestOptions = {
  method?: 'GET' | 'POST';
  body?: Record<string, unknown>;
  query?: Record<string, string | number | boolean | Array<string | number> | undefined>;
  signal?: AbortSignal;
  correlationId?: string;
};

export type ReviewResponse<T> = {
  data: T;
  etag: string | null;
  status: number;
};

function buildQuery(query: ReviewRequestOptions['query']): string {
  if (!query) return '';
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined) continue;
    if (Array.isArray(value)) {
      for (const v of value) params.append(key, String(v));
    } else {
      params.set(key, String(value));
    }
  }
  const s = params.toString();
  return s ? `?${s}` : '';
}

const REQUEST_TIMEOUT_MS = 15_000; // §17: queue request timeout 15 s

/**
 * Network failures: fetch rejections (TypeError in browsers; anything that is not an
 * HTTP response). Server responses — 4xx/5xx/409/ProblemDetails — are NEVER network failures.
 */
export function isNetworkFailure(error: unknown): boolean {
  return error instanceof TypeError;
}

/** Review HTTP helper: bearer auth, ProblemDetails parsing, ETag capture. Throws ReviewApiError. */
export async function reviewRequest<T>(
  path: string,
  options: ReviewRequestOptions = {},
): Promise<ReviewResponse<T>> {
  const result = await fetchOnce<T>(path, options);
  if (result) return result;

  // §20/§17: ONE retry with the SAME correlationId, network failures only
  // (never for HTTP responses, 4xx, 409, or timeouts — those return/throw as-is).
  if (options.signal?.aborted) throw new DOMException('Aborted', 'AbortError');
  const retried = await fetchOnce<T>(path, options);
  if (retried) return retried;
  throw new ReviewApiError(0, undefined, options.correlationId ?? undefined);
}

async function fetchOnce<T>(
  path: string,
  options: ReviewRequestOptions,
): Promise<ReviewResponse<T> | null> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'X-Correlation-ID': options.correlationId ?? newCorrelationId(),
  };
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  Object.assign(headers, authorizationHeader());

  // Same correlation id for the retry: seed from the first attempt.
  const correlationId = headers['X-Correlation-ID'];
  options.correlationId = correlationId;

  const timeoutController = new AbortController();
  const timeoutId = setTimeout(() => timeoutController.abort(), REQUEST_TIMEOUT_MS);
  const signal = options.signal ?? timeoutController.signal;

  let response: Response;
  try {
    response = await fetch(buildApiUrl(`/api/v1${path}${buildQuery(options.query)}`), {
      method: options.method ?? 'GET',
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      signal,
    });
  } catch (error) {
    // Caller cancelled (unmount / StrictMode re-mount / query key change): not a failure.
    // Re-throw the original AbortError so callers and React Query can ignore it quietly.
    if (options.signal?.aborted || (error instanceof DOMException && error.name === 'AbortError' && options.signal)) {
      throw error;
    }
    if (isNetworkFailure(error)) {
      return null; // retryable
    }
    throw new ReviewApiError(0, undefined, correlationId);
  } finally {
    clearTimeout(timeoutId);
  }

  const correlationId0 = headers['X-Correlation-ID'];

  reportUnauthorized(response.status, path);

  if (!response.ok) {
    let problem: ProblemDetailsError | undefined;
    try {
      problem = parseProblemDetails(await response.json());
    } catch {
      problem = undefined;
    }
    throw new ReviewApiError(response.status, problem, correlationId0);
  }

  if (response.status === 204) {
    return { data: undefined as T, etag: null, status: 204 };
  }

  const data = (await response.json()) as T;
  return { data, etag: stripQuotes(response.headers.get('ETag')), status: response.status };
}