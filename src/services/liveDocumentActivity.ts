import { isActiveLifecycleState, toLifecycleState } from '@/models/LifecycleState';

/**
 * Live document status (no reload needed).
 *
 * Documents change state on the server after the request that started the work has returned: an upload is
 * classified, extracted and moved to review in the background. Screens that only refetch after a user action
 * therefore kept showing the old state until the page was reloaded. One shared heartbeat now refreshes every
 * status view: quickly while any document is queued or processing (or just after an upload or reprocess),
 * slowly otherwise so changes made elsewhere (intake, other users) still arrive. Hidden tabs do not poll.
 */
export const LIVE_ACTIVE_POLL_MS = 5_000;
export const LIVE_IDLE_POLL_MS = 30_000;
/** After an upload or reprocess, poll quickly for this long even before the list reports the new document. */
export const LIVE_RECENT_ACTION_WINDOW_MS = 120_000;

let lastActionAt = Number.NEGATIVE_INFINITY;
let activeSeen = false;
const liveListeners = new Set<() => void>();

/** A user action (upload, reprocess, review completion) that starts server-side work. */
export function markDocumentActivity(now = Date.now()) {
  lastActionAt = now;
}

/** Report the documents a screen just loaded, so the heartbeat knows whether work is in flight. */
export function reportDocumentStatuses(items: ReadonlyArray<{ status?: unknown; documentStatus?: unknown; currentStage?: unknown }>) {
  activeSeen = items.some((item) => isActiveLifecycleState(toLifecycleState(item.documentStatus ?? item.status, item.currentStage)));
}

export function nextLivePollDelay(now = Date.now()) {
  return activeSeen || now - lastActionAt < LIVE_RECENT_ACTION_WINDOW_MS ? LIVE_ACTIVE_POLL_MS : LIVE_IDLE_POLL_MS;
}

/** Screens that load documents outside React Query (Home, Processing status) reload on every heartbeat. */
export function subscribeToLiveDocumentRefresh(listener: () => void) {
  liveListeners.add(listener);
  return () => { liveListeners.delete(listener); };
}

export function emitLiveDocumentRefresh() {
  liveListeners.forEach((listener) => {
    try { listener(); } catch { /* one screen's failure must not stop the others */ }
  });
}

/** Test helper. */
export function resetLiveDocumentActivity() {
  lastActionAt = Number.NEGATIVE_INFINITY;
  activeSeen = false;
  liveListeners.clear();
}
