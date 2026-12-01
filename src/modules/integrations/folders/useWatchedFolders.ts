import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  browseFolders, checkFolderSourceAgain, createFolderSource, deleteFolderSource, fetchFolderIntakeSettings, fetchFolderSources, fetchSourceActivity,
  pauseFolderSource, resumeFolderSource, updateFolderSource,
} from './watchedFoldersApi';
import type { FolderSourceDraft } from './watchedFolderRules';

const POLL_MS = 30_000;

export const folderSourceKeys = {
  all: ['folder-sources'] as const,
  list: ['folder-sources', 'list'] as const,
  activity: (ids: string) => ['folder-sources', 'activity', ids] as const,
  settings: ['folder-sources', 'settings'] as const,
  browse: (path: string) => ['folder-sources', 'browse', path] as const,
};

export function useFolderSources() {
  return useQuery({ queryKey: folderSourceKeys.list, queryFn: fetchFolderSources, refetchInterval: POLL_MS });
}

/** Activity rows of the given folders only (the shared log also holds email rows). */
export function useFolderActivity(sourceIds: string[] | undefined) {
  const key = (sourceIds ?? []).join(',');
  return useQuery({
    queryKey: folderSourceKeys.activity(key),
    queryFn: () => fetchSourceActivity(sourceIds, 100),
    enabled: sourceIds !== undefined,
    refetchInterval: POLL_MS,
  });
}

export function useFolderIntakeSettings() {
  return useQuery({ queryKey: folderSourceKeys.settings, queryFn: fetchFolderIntakeSettings, staleTime: 60_000, retry: 2 });
}

export function useBrowseFolders(path: string, enabled: boolean) {
  return useQuery({ queryKey: folderSourceKeys.browse(path), queryFn: () => browseFolders(path || undefined), enabled, retry: false });
}

function useWrite<TVariables, TResult>(fn: (variables: TVariables) => Promise<TResult>) {
  const queryClient = useQueryClient();
  return useMutation({ mutationFn: fn, onSettled: () => { void queryClient.invalidateQueries({ queryKey: folderSourceKeys.all }); } });
}

export const useSaveFolderSource = () =>
  useWrite(({ id, draft }: { id?: string; draft: FolderSourceDraft }) => (id ? updateFolderSource(id, draft) : createFolderSource(draft)));

export const useDeleteFolderSource = () => useWrite((id: string) => deleteFolderSource(id));

export const useToggleFolderSource = () => useWrite(({ id, enabled }: { id: string; enabled: boolean }) => (enabled ? resumeFolderSource(id) : pauseFolderSource(id)));

export const useCheckFolderAgain = () => useWrite((id: string) => checkFolderSourceAgain(id));
