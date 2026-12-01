import { authorizationHeader, readAuthToken, reportUnauthorized } from '@/services/httpBase';
import { API_BASE_URL, buildApiUrl } from '@/services/apiRoutes';

export type SchemaFieldError = { fieldName?: string; message: string };

export class SchemaApiError extends Error {
  readonly status: number;
  readonly fieldErrors: SchemaFieldError[];

  constructor(status: number, message: string, fieldErrors: SchemaFieldError[] = []) {
    super(message);
    this.name = 'SchemaApiError';
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

type RequestOptions = { method?: 'GET' | 'POST' | 'PUT' | 'DELETE'; query?: Record<string, string | number | undefined>; body?: unknown; headers?: Record<string, string> };

async function readError(response: Response): Promise<SchemaApiError> {
  const fallback = `Request failed with status ${response.status}`;
  try {
    const problem = await response.json() as { title?: string; detail?: string; message?: string; errors?: Array<{ field?: string; message?: string }> };
    const fieldErrors = (problem.errors ?? []).filter((item) => item.message).map((item) => ({ fieldName: item.field, message: item.message as string }));
    return new SchemaApiError(response.status, problem.detail ?? problem.message ?? problem.title ?? fallback, fieldErrors);
  } catch {
    return new SchemaApiError(response.status, fallback);
  }
}

export async function schemaRequestWithMeta<T>(path: string, options: RequestOptions = {}): Promise<{ data: T; etag: string | null }> {
  const params = new URLSearchParams();
  Object.entries(options.query ?? {}).forEach(([key, value]) => {
    if (value !== undefined && value !== '' && value !== 'All') params.set(key, String(value));
  });
  const queryString = params.toString();
  const isForm = typeof FormData !== 'undefined' && options.body instanceof FormData;
  const headers: Record<string, string> = { Accept: 'application/json, application/problem+json', ...(options.headers ?? {}) };
  Object.assign(headers, authorizationHeader());
  if (options.body !== undefined && !isForm) headers['Content-Type'] = 'application/json';

  let response: Response;
  try {
    response = await fetch(buildApiUrl(queryString ? `${path}?${queryString}` : path), {
      method: options.method ?? 'GET',
      headers,
      body: options.body === undefined ? undefined : isForm ? (options.body as FormData) : JSON.stringify(options.body),
    });
  } catch {
    throw new SchemaApiError(0, 'Unable to reach the server. Check your connection and try again.');
  }

  reportUnauthorized(response.status, path);
  if (!response.ok) throw await readError(response);
  const etag = response.headers.get('ETag');
  if (response.status === 204) return { data: undefined as T, etag };
  return { data: await response.json() as T, etag };
}

export async function schemaRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  return (await schemaRequestWithMeta<T>(path, options)).data;
}

/** Downloads a file with the bearer token and hands it to the browser. The token goes only to the API host. */
export async function downloadSchemaFile(pathOrUrl: string, fileName: string): Promise<void> {
  const absolute = /^https?:\/\//i.test(pathOrUrl);
  const url = absolute ? pathOrUrl : buildApiUrl(pathOrUrl);
  const headers: Record<string, string> = {};
  const token = readAuthToken();
  if (token && (!absolute || url.startsWith(API_BASE_URL))) headers.Authorization = `Bearer ${token}`;
  let response: Response;
  try {
    response = await fetch(url, { headers });
  } catch {
    throw new SchemaApiError(0, 'Unable to reach the server. Check your connection and try again.');
  }
  if (!response.ok) throw await readError(response);
  const href = URL.createObjectURL(await response.blob());
  const link = document.createElement('a');
  link.href = href;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(href);
}
