import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAppSelector } from '@/store/hooks';
import {
  createApiSource, deleteApiSource, disableApiSource, disableSigning, enableApiSource, enableSigning, fetchApiIntakeSettings, fetchApiSource,
  fetchApiSourceRequests, fetchApiSources, regenerateApiKey, regenerateHmacSecret, revokePreviousApiKey, revokePreviousHmacSecret, updateApiSource,
} from './apiSourcesApi';
import type { ApiSourceDraft, GracePeriod } from './apiSourceRules';
import type { ApiCredentialDto, ApiSourceDto } from './apiSourcesApi';

const POLL_MS = 30_000;

export const apiSourceKeys = {
  all: ['api-sources'] as const,
  list: ['api-sources', 'list'] as const,
  detail: (id: string) => ['api-sources', 'detail', id] as const,
  requests: (id: string) => ['api-sources', 'requests', id] as const,
  settings: ['api-sources', 'settings'] as const,
};

export function useApiSources() {
  return useQuery({ queryKey: apiSourceKeys.list, queryFn: fetchApiSources, refetchInterval: POLL_MS });
}

export function useApiSource(id: string | undefined) {
  return useQuery({ queryKey: apiSourceKeys.detail(id ?? ''), queryFn: () => fetchApiSource(id ?? ''), enabled: !!id, refetchInterval: POLL_MS });
}

export function useApiSourceRequests(id: string | undefined, enabled: boolean) {
  return useQuery({ queryKey: apiSourceKeys.requests(id ?? ''), queryFn: () => fetchApiSourceRequests(id ?? ''), enabled: !!id && enabled, refetchInterval: POLL_MS });
}

export function useApiIntakeSettings() {
  return useQuery({ queryKey: apiSourceKeys.settings, queryFn: fetchApiIntakeSettings, staleTime: 60_000, retry: 2 });
}

function useWrite<TVariables, TResult>(fn: (variables: TVariables) => Promise<TResult>) {
  const queryClient = useQueryClient();
  return useMutation({ mutationFn: fn, onSettled: () => { void queryClient.invalidateQueries({ queryKey: apiSourceKeys.all }); } });
}

export const useCreateApiSource = () => useWrite((draft: ApiSourceDraft) => createApiSource(draft));
export const useUpdateApiSource = () => useWrite(({ id, draft }: { id: string; draft: ApiSourceDraft }) => updateApiSource(id, draft));
export const useDeleteApiSource = () => useWrite((id: string) => deleteApiSource(id));
export const useSetSigning = () =>
  useWrite(({ id, on }: { id: string; on: boolean }): Promise<ApiCredentialDto | ApiSourceDto> => (on ? enableSigning(id) : disableSigning(id)));
export const useSetApiSourceEnabled = () => useWrite(({ id, on }: { id: string; on: boolean }) => (on ? enableApiSource(id) : disableApiSource(id)));
export const useRegenerate = () =>
  useWrite(({ id, kind, grace }: { id: string; kind: 'apiKey' | 'hmacSecret'; grace: GracePeriod }) => (kind === 'apiKey' ? regenerateApiKey(id, grace) : regenerateHmacSecret(id, grace)));
export const useRevokePrevious = () =>
  useWrite(({ id, kind }: { id: string; kind: 'apiKey' | 'hmacSecret' }) => (kind === 'apiKey' ? revokePreviousApiKey(id) : revokePreviousHmacSecret(id)));

/** SR-03: only users with Integrations.Manage may change sources. The server enforces this again. */
export function useCanManageApiSources(): boolean {
  const user = useAppSelector((state) => state.auth.user);
  if (!user) return true;
  if (Array.isArray(user.permissions)) return user.permissions.includes('Integrations.Manage');
  const roles = Array.isArray(user.roles) && user.roles.length > 0 ? user.roles : [user.role];
  return roles.some((role) => role === 'TenantAdmin' || role === 'SchemaDesigner');
}
