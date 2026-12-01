import { useQuery } from '@tanstack/react-query';
import { EXPORTS_ENABLED } from './exportsFlag';
import { fetchExportList, latestExportIdByDocument, latestExportStatusByDocument } from './exportsApi';

const EXPORT_POLL_MS = 30_000;

function useLiveExportStatusMap(enabled = true) {
  const query = useQuery({
    queryKey: ['exports', 'latest-by-document'],
    queryFn: async () => {
      const items = await fetchExportList();
      return { status: latestExportStatusByDocument(items), id: latestExportIdByDocument(items) };
    },
    enabled,
    staleTime: 15_000,
    refetchInterval: EXPORT_POLL_MS,
    // A failed export lookup must never break the grid; rows simply show "Not Exported".
    retry: false,
  });
  return query.data?.status ?? new Map<string, string>();
}

/** documentId -> latest export id, from the same cached request as the status map. */
function useLiveExportIdMap(enabled = true) {
  const query = useQuery({
    queryKey: ['exports', 'latest-by-document'],
    queryFn: async () => {
      const items = await fetchExportList();
      return { status: latestExportStatusByDocument(items), id: latestExportIdByDocument(items) };
    },
    enabled,
    staleTime: 15_000,
    refetchInterval: EXPORT_POLL_MS,
    retry: false,
  });
  return query.data?.id ?? new Map<string, string>();
}

const EMPTY_MAP = new Map<string, string>();
function useNoExportStatusMap(_enabled = true) {
  return EMPTY_MAP;
}
export const useExportIdMap: (enabled?: boolean) => Map<string, string> = EXPORTS_ENABLED ? useLiveExportIdMap : useNoExportStatusMap;

/**
 * documentId -> latest export status. The flag is a build-time constant, so the implementation is chosen once at
 * load: with the flag off no query (and no QueryClient) is involved and the screens behave exactly as before.
 */
export const useExportStatusMap: (enabled?: boolean) => Map<string, string> = EXPORTS_ENABLED ? useLiveExportStatusMap : useNoExportStatusMap;
