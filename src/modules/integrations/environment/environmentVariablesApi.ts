import { requestJson } from '@/services/apiClient';
import { API_VERSION_PREFIX } from '@/services/apiRoutes';

export interface EnvironmentVariableDto {
  id: string;
  name: string;
  description: string;
  createdBy: string;
  createdAtUtc: string;
  updatedBy: string;
  updatedAtUtc: string;
}

export interface CreateEnvironmentVariableRequest {
  name: string;
  value: string;
  description?: string;
}

export interface UpdateEnvironmentVariableRequest {
  value?: string;
  description?: string;
}

export const ENV_VARS_ENDPOINT = `${API_VERSION_PREFIX}/integrations/environment-variables`;

function unwrap<T>(response: unknown): T {
  const wrapped = response as { data?: unknown } | null;
  return (wrapped && typeof wrapped === 'object' && !Array.isArray(wrapped) && 'data' in wrapped && wrapped.data !== undefined ? wrapped.data : response) as T;
}

export async function fetchEnvironmentVariables(): Promise<EnvironmentVariableDto[]> {
  const result = await requestJson<unknown>(ENV_VARS_ENDPOINT);
  return unwrap<EnvironmentVariableDto[]>(result) ?? [];
}

export async function createEnvironmentVariable(request: CreateEnvironmentVariableRequest): Promise<EnvironmentVariableDto> {
  const result = await requestJson<unknown>(ENV_VARS_ENDPOINT, {
    method: 'POST',
    body: JSON.stringify(request),
  });
  return unwrap<EnvironmentVariableDto>(result);
}

export async function updateEnvironmentVariable(id: string, request: UpdateEnvironmentVariableRequest): Promise<EnvironmentVariableDto> {
  const result = await requestJson<unknown>(`${ENV_VARS_ENDPOINT}/${id}`, {
    method: 'PUT',
    body: JSON.stringify(request),
  });
  return unwrap<EnvironmentVariableDto>(result);
}

export async function deleteEnvironmentVariable(id: string): Promise<void> {
  await requestJson<void>(`${ENV_VARS_ENDPOINT}/${id}`, {
    method: 'DELETE',
  });
}
