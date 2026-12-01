import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  createSftpSource, deleteSftpSource, fetchSftpSettings, fetchSftpSources, fetchSourceActivity, pauseSftpSource, pollSftpSourceNow, resumeSftpSource,
  updateSftpSource,
} from './sftpSourcesApi';
import type { SftpSourceDraft } from './sftpSourceRules';

const POLL_MS = 30_000;

export const sftpSourceKeys = {
  all: ['sftp-sources'] as const,
  list: ['sftp-sources', 'list'] as const,
  activity: (ids: string) => ['sftp-sources', 'activity', ids] as const,
  settings: ['sftp-sources', 'settings'] as const,
};

export function useSftpSources() {
  return useQuery({ queryKey: sftpSourceKeys.list, queryFn: fetchSftpSources, refetchInterval: POLL_MS });
}

/** Activity rows of the given SFTP sources only (the shared log also holds email and folder rows). */
export function useSftpActivity(sourceIds: string[] | undefined) {
  const key = (sourceIds ?? []).join(',');
  return useQuery({
    queryKey: sftpSourceKeys.activity(key),
    queryFn: () => fetchSourceActivity(sourceIds, 100),
    enabled: sourceIds !== undefined,
    refetchInterval: POLL_MS,
  });
}

export function useSftpSettings() {
  return useQuery({ queryKey: sftpSourceKeys.settings, queryFn: fetchSftpSettings, staleTime: 60_000, retry: 2 });
}

function useWrite<TVariables, TResult>(fn: (variables: TVariables) => Promise<TResult>) {
  const queryClient = useQueryClient();
  return useMutation({ mutationFn: fn, onSettled: () => { void queryClient.invalidateQueries({ queryKey: sftpSourceKeys.all }); } });
}

export const useSaveSftpSource = () =>
  useWrite(({ id, draft }: { id?: string; draft: SftpSourceDraft }) => (id ? updateSftpSource(id, draft) : createSftpSource(draft)));

export const useDeleteSftpSource = () => useWrite((id: string) => deleteSftpSource(id));

export const useToggleSftpSource = () => useWrite(({ id, enabled }: { id: string; enabled: boolean }) => (enabled ? resumeSftpSource(id) : pauseSftpSource(id)));

export const usePollSftpNow = () => useWrite((id: string) => pollSftpSourceNow(id));
