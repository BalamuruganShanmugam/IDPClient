import { API_VERSION_PREFIX, buildApiUrl } from '@/services/apiRoutes';
import {
  buildSourcePayload,
  trimConfig,
  type EmailIntakeRun,
  type EmailSourceConfig,
  type EmailSourceRecord,
  type MailboxFolder,
  type MailboxTestResult,
} from './emailSourceTypes';

const SOURCES = `${API_VERSION_PREFIX}/integrations/sources`;
const EMAIL = `${API_VERSION_PREFIX}/integrations/email`;

/** Error from the email API, with the server's list of validation messages when it sent one. */
export class EmailApiError extends Error {
  constructor(message: string, public readonly details: string[] = [], public readonly status = 0) {
    super(message);
    this.name = 'EmailApiError';
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(buildApiUrl(path), {
      ...init,
      headers: {
        Accept: 'application/json',
        ...(init.body ? { 'Content-Type': 'application/json' } : {}),
        ...(init.headers ?? {}),
      },
    });
  } catch {
    throw new EmailApiError('Could not reach the Bold IDP server.');
  }

  if (!response.ok) {
    let message = `Request failed with status ${response.status}`;
    let details: string[] = [];
    try {
      const data = (await response.json()) as { error?: string; message?: string; errors?: unknown };
      message = data.error ?? data.message ?? message;
      if (Array.isArray(data.errors)) {
        details = data.errors.filter((entry): entry is string => typeof entry === 'string');
      }
    } catch {
      // Body was not JSON; keep the status message.
    }
    throw new EmailApiError(message, details, response.status);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  const text = await response.text();
  return (text ? JSON.parse(text) : undefined) as T;
}

export function testEmailConnection(config: EmailSourceConfig) {
  return request<MailboxTestResult>(`${EMAIL}/test`, { method: 'POST', body: JSON.stringify(trimConfig(config)) });
}

export function listEmailFolders(config: EmailSourceConfig) {
  return request<MailboxFolder[]>(`${EMAIL}/folders`, { method: 'POST', body: JSON.stringify(trimConfig(config)) });
}

export async function findEmailSource(): Promise<EmailSourceRecord | null> {
  const sources = await request<EmailSourceRecord[]>(`${SOURCES}/by-type/Email`);
  return sources?.[0] ?? null;
}

export function createEmailSource(config: EmailSourceConfig, name: string) {
  return request<EmailSourceRecord>(SOURCES, { method: 'POST', body: JSON.stringify(buildSourcePayload(config, name)) });
}

export function updateEmailSource(id: string, version: number, config: EmailSourceConfig, name: string) {
  const payload = buildSourcePayload(config, name);
  return request<EmailSourceRecord>(`${SOURCES}/${id}`, {
    method: 'PUT',
    body: JSON.stringify({
      name: payload.name,
      configurationJson: payload.configurationJson,
      credentialPath: payload.credentialPath,
      notes: payload.notes,
      version,
    }),
  });
}

export function activateEmailSource(id: string) {
  return request<{ id: string; status: string; isEnabled: boolean; version: number }>(`${EMAIL}/sources/${id}/activate`, { method: 'POST' });
}

export function pauseEmailSource(id: string) {
  return request<{ id: string; status: string; isEnabled: boolean; version: number }>(`${EMAIL}/sources/${id}/pause`, { method: 'POST' });
}

export function runEmailSourceNow(id: string) {
  return request<{ message: string }>(`${EMAIL}/sources/${id}/run`, { method: 'POST' });
}

export function getEmailRuns(id: string, limit = 20) {
  return request<EmailIntakeRun[]>(`${EMAIL}/sources/${id}/runs?limit=${limit}`);
}

export function getEmailSource(id: string) {
  return request<EmailSourceRecord>(`${SOURCES}/${id}`);
}
