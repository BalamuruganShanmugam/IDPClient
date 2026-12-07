import { useEffect } from 'react';
import { useQueryClient, type QueryClient } from '@tanstack/react-query';
import { subscribeToDocumentRepositoryChanges } from '@/services/document.service';
import { emitLiveDocumentRefresh, markDocumentActivity, nextLivePollDelay } from '@/services/liveDocumentActivity';

/**
 * The status lists and counters refreshed by the heartbeat. Review workspaces and document detail pages are left
 * alone, so an open draft is never reloaded under the reviewer; they poll their own status already.
 */
export function refreshDocumentStatusViews(queryClient: QueryClient, { emit = true }: { emit?: boolean } = {}) {
  void queryClient.invalidateQueries({ queryKey: ['documents', 'repository'] });
  void queryClient.invalidateQueries({ queryKey: ['monitoring', 'pipeline'] });
  void queryClient.invalidateQueries({ queryKey: ['monitoring', 'overview'] });
  void queryClient.invalidateQueries({ queryKey: ['monitoring', 'summary'] });
  void queryClient.invalidateQueries({ queryKey: ['reviewQueue'] });
  void queryClient.invalidateQueries({ queryKey: ['reviews'], exact: true });
  void queryClient.invalidateQueries({ queryKey: ['reviews', 'stats'], exact: true });
  if (emit) emitLiveDocumentRefresh();
}

/** Mounted once in the app providers: keeps every document status view current without a reload. */
export function LiveDocumentUpdates() {
  const queryClient = useQueryClient();

  // A user action changed documents (upload, review completed, import): refresh now and poll quickly for a while.
  useEffect(() => subscribeToDocumentRepositoryChanges(() => {
    markDocumentActivity();
    // Screens outside React Query already reload on this same change event.
    refreshDocumentStatusViews(queryClient, { emit: false });
  }), [queryClient]);

  useEffect(() => {
    let timer: number | undefined;
    const schedule = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(tick, nextLivePollDelay());
    };
    const tick = () => {
      if (typeof document === 'undefined' || document.visibilityState !== 'hidden') refreshDocumentStatusViews(queryClient);
      schedule();
    };
    // Returning to the tab shows the current state at once.
    const onVisible = () => { if (document.visibilityState === 'visible') tick(); };
    document.addEventListener('visibilitychange', onVisible);
    schedule();
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [queryClient]);

  return null;
}
