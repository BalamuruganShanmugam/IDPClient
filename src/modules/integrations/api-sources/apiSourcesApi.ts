// S-009E admin API for REST API sources. JSON is camelCase (server System.Text.Json web defaults).
import { requestJson } from '@/services/apiClient';
import { API_ENDPOINTS } from '@/services/apiRoutes';
import { toCreateRequest, toUpdateRequest, type ApiSourceDraft, type GracePeriod } from './apiSourceRules';

export type ApiRequestDto = {
  id: string;
  occurredOn: string;
  result: string;
  httpStatus: number;
  fileName?: string | null;
  externalReference?: string | null;
  documentId?: string | null;
  pages: number;
  callerIp: string;
};

export type ApiSourceDto = {
  id: string;
  publicId: string;
  name: string;
  description: string;
  endpointPath: string;
  enabled: boolean;
  signingEnabled: boolean;
  maxFileSizeMb: number;
  allowedIpRanges: string[];
  apiKeyLast4: string;
  previousApiKeyExpiresOn?: string | null;
  hmacSecretLast4?: string | null;
  previousHmacSecretExpiresOn?: string | null;
  createdOn: string;
  updatedOn: string;
  lastReceivedOn?: string | null;
  accepted24h: number;
  rejected24h: number;
  accepted7d: number;
  lastError?: ApiRequestDto | null;
};

export type ApiSourceCreatedDto = { source: ApiSourceDto; apiKey: string; hmacSecret?: string | null };

export type ApiCredentialDto = { source: ApiSourceDto; value: string };

export type ApiIntakeSettings = {
  publicBaseUrl: string;
  fileTypes: string[];
  maxPagesPerDocument: number;
  maxFileSizeMbCeiling: number;
  maxIpRanges: number;
  signatureWindowSeconds: number;
  idempotencyDays: number;
};

function unwrap<T>(response: unknown): T {
  const wrapped = response as { data?: unknown } | null;
  return (wrapped && typeof wrapped === 'object' && !Array.isArray(wrapped) && 'data' in wrapped && wrapped.data !== undefined ? wrapped.data : response) as T;
}

const post = <T>(path: string, body?: unknown) =>
  requestJson<unknown>(path, { method: 'POST', body: body === undefined ? undefined : JSON.stringify(body) }).then((r) => unwrap<T>(r));

const routes = API_ENDPOINTS.apiSources;

export const fetchApiSources = async () => unwrap<ApiSourceDto[]>(await requestJson<unknown>(routes.list)) ?? [];

export const fetchApiSource = async (id: string) => unwrap<ApiSourceDto>(await requestJson<unknown>(routes.detail(id)));

export const fetchApiIntakeSettings = async () => unwrap<ApiIntakeSettings>(await requestJson<unknown>(routes.settings));

export const fetchApiSourceRequests = async (id: string, limit = 100) =>
  unwrap<ApiRequestDto[]>(await requestJson<unknown>(`${routes.requests(id)}?limit=${limit}`)) ?? [];

export const createApiSource = (draft: ApiSourceDraft) => post<ApiSourceCreatedDto>(routes.list, toCreateRequest(draft));

export const updateApiSource = (id: string, draft: ApiSourceDraft) =>
  requestJson<unknown>(routes.detail(id), { method: 'PUT', body: JSON.stringify(toUpdateRequest(draft)) }).then((r) => unwrap<ApiSourceDto>(r));

export const deleteApiSource = (id: string) => requestJson<void>(routes.detail(id), { method: 'DELETE' });

export const enableSigning = (id: string) => post<ApiCredentialDto>(routes.action(id, 'signing/enable'));

export const disableSigning = (id: string) => post<ApiSourceDto>(routes.action(id, 'signing/disable'));

export const regenerateApiKey = (id: string, gracePeriod: GracePeriod) => post<ApiCredentialDto>(routes.action(id, 'api-key/regenerate'), { gracePeriod });

export const regenerateHmacSecret = (id: string, gracePeriod: GracePeriod) => post<ApiCredentialDto>(routes.action(id, 'hmac-secret/regenerate'), { gracePeriod });

export const revokePreviousApiKey = (id: string) => post<ApiSourceDto>(routes.action(id, 'api-key/revoke-previous'));

export const revokePreviousHmacSecret = (id: string) => post<ApiSourceDto>(routes.action(id, 'hmac-secret/revoke-previous'));

export const enableApiSource = (id: string) => post<ApiSourceDto>(routes.action(id, 'enable'));

export const disableApiSource = (id: string) => post<ApiSourceDto>(routes.action(id, 'disable'));
