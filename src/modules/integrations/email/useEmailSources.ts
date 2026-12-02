import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  createEmailSource, deleteEmailSource, fetchEmailActivity, fetchEmailIntakeSettings, fetchEmailSources, fetchFolders, pauseEmailSource,
  pollEmailSourceNow, reconnectEmailSource, resumeEmailSource, updateEmailSource,
} from './emailSourcesApi';
import type { EmailSourceDraft, EmailSourceType } from './emailSourceRules';

const POLL_MS = 30_000;

export const emailSourceKeys = {
  all: ['email-sources'] as const,
  list: ['email-sources', 'list'] as const,
  activity: ['email-sources', 'activity'] as const,
  folders: (type: string, account: string, connectionId: string, mailbox: string) => ['email-sources', 'folders', type, account, connectionId, mailbox] as const,
  settings: ['email-sources', 'settings'] as const,
};

export function useEmailSources() {
  return useQuery({ queryKey: emailSourceKeys.list, queryFn: fetchEmailSources, refetchInterval: POLL_MS });
}

export function useEmailActivity() {
  return useQuery({ queryKey: emailSourceKeys.activity, queryFn: () => fetchEmailActivity(), refetchInterval: POLL_MS });
}

export function useFolders(type: EmailSourceType, account: string, connectionId: string, mailbox: string, skip = false) {
  return useQuery({
    queryKey: emailSourceKeys.folders(type, account, connectionId, mailbox),
    queryFn: () => fetchFolders(type, account, connectionId, mailbox),
    enabled: !skip && Boolean(account || connectionId),
    retry: false,
  });
}

/** Fake (simulated) or Live sign-in, and which providers are configured. Rarely changes. */
export function useEmailIntakeSettings() {
  return useQuery({ queryKey: emailSourceKeys.settings, queryFn: fetchEmailIntakeSettings, staleTime: 60_000, retry: 2 });
}

/** Every write refreshes sources and activity. */
function useWrite<TVariables, TResult>(fn: (variables: TVariables) => Promise<TResult>) {
  const queryClient = useQueryClient();
  return useMutation({ mutationFn: fn, onSettled: () => { void queryClient.invalidateQueries({ queryKey: emailSourceKeys.all }); } });
}

export const useSaveEmailSource = () =>
  useWrite(({ id, draft }: { id?: string; draft: EmailSourceDraft }) => (id ? updateEmailSource(id, draft) : createEmailSource(draft)));

export const useDeleteEmailSource = () => useWrite((id: string) => deleteEmailSource(id));

export const useToggleEmailSource = () => useWrite(({ id, enabled }: { id: string; enabled: boolean }) => (enabled ? resumeEmailSource(id) : pauseEmailSource(id)));

export const usePollEmailSourceNow = () => useWrite((id: string) => pollEmailSourceNow(id));

export const useReconnectEmailSource = () =>
  useWrite(({ id, account, connectionId }: { id: string; account?: string; connectionId?: string }) => reconnectEmailSource(id, { account, connectionId }));
