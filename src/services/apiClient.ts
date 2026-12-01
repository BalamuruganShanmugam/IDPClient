import { buildApiUrl, isExternalApiConfigured } from './apiRoutes';
import { authorizationHeader, reportUnauthorized } from './httpBase';

export function isServerApiConfigured() {
  return isExternalApiConfigured();
}

/** Normal calls give up after 60 s; uploads of large files keep the longer allowance. */
export const DEFAULT_TIMEOUT_MS = 60_000;
export const UPLOAD_TIMEOUT_MS = 300_000;

/** Error that keeps the HTTP status and any field messages; `message` stays the text callers already show. */
export class ApiError extends Error {
  readonly status: number;
  readonly fieldErrors: Array<{ field: string; message: string }>;
  readonly correlationId?: string;

  constructor(message: string, status: number, fieldErrors: Array<{ field: string; message: string }> = [], correlationId?: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.fieldErrors = fieldErrors;
    this.correlationId = correlationId;
  }
}

/** Readable text from a ProblemDetails body ({title, detail, errors[]}) or the older {message}/{error} shape. */
export function describeErrorBody(data: unknown, fallback: string): { message: string; fieldErrors: Array<{ field: string; message: string }>; correlationId?: string } {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return { message: fallback, fieldErrors: [] };
  const body = data as Record<string, unknown>;
  const text = (value: unknown) => (typeof value === 'string' && value.trim() ? value.trim() : undefined);
  const fieldErrors = Array.isArray(body.errors)
    ? body.errors
        .filter((e): e is Record<string, unknown> => !!e && typeof e === 'object')
        .map((e) => ({ field: text(e.field) ?? '', message: text(e.message) ?? '' }))
        .filter((e) => e.message)
    : [];
  const headline = text(body.detail) ?? text(body.message) ?? text(body.error) ?? text(body.title) ?? fallback;
  const fieldText = fieldErrors.map((e) => (e.field && e.field !== 'body' ? `${e.field}: ${e.message}` : e.message));
  const message = fieldText.length ? `${headline} ${fieldText.join('; ')}` : headline;
  return { message, fieldErrors, correlationId: text(body.correlationId) };
}

/**
 * Short text for showing an error to a person: the server's own messages without repeats (a ProblemDetails body
 * often carries the same sentence in `detail` and in `errors[]`).
 */
export function errorText(error: unknown, fallback = 'Something went wrong. Try again.'): string {
  if (error instanceof ApiError && error.fieldErrors.length > 0) {
    return Array.from(new Set(error.fieldErrors.map((e) => e.message))).join(' ');
  }
  return error instanceof Error && error.message ? error.message : fallback;
}

async function toApiError(response: Response): Promise<ApiError> {
  const fallback = `Request failed with status ${response.status}`;
  try {
    const parsed = describeErrorBody(await response.json(), fallback);
    return new ApiError(parsed.message, response.status, parsed.fieldErrors, parsed.correlationId);
  } catch {
    return new ApiError(fallback, response.status);
  }
}

export async function requestJson<T>(path: string, init: RequestInit = {}, timeoutMs: number = DEFAULT_TIMEOUT_MS): Promise<T> {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(buildUrl(path), {
      ...init,
      headers: {
        Accept: 'application/json',
        ...(init.body ? { 'Content-Type': 'application/json' } : {}),
        ...authorizationHeader(),
        ...(init.headers ?? {}),
      },
      signal: controller.signal,
    });

    if (!response.ok) {
      reportUnauthorized(response.status, path);
      throw await toApiError(response);
    }

    if (response.status === 204) {
      return undefined as T;
    }

    return (await response.json()) as T;
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new Error('Request timed out');
    }

    throw error instanceof Error ? error : new Error('Request failed');
  } finally {
    window.clearTimeout(timeout);
  }
}

export async function requestMultipart<T>(path: string, formData: FormData, init: RequestInit = {}): Promise<T> {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), UPLOAD_TIMEOUT_MS);

  try {
    const response = await fetch(buildUrl(path), {
      ...init,
      method: init.method ?? 'POST',
      body: formData,
      headers: {
        Accept: 'application/json',
        ...authorizationHeader(),
        ...(init.headers ?? {}),
      },
      signal: controller.signal,
    });

    if (!response.ok) {
      reportUnauthorized(response.status, path);
      throw await toApiError(response);
    }

    if (response.status === 204) {
      return undefined as T;
    }

    return (await response.json()) as T;
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new Error('Request timed out');
    }

    throw error instanceof Error ? error : new Error('Request failed');
  } finally {
    window.clearTimeout(timeout);
  }
}

function buildUrl(path: string) {
  return buildApiUrl(path);
}
