// One place that reacts to an expired or rejected session (HTTP 401). The API client only reports the event; the app
// registers what to do about it (see SessionExpiryBridge). Kept free of store/router imports to avoid import cycles.

type Handler = () => void;
let handler: Handler | null = null;
let refreshHandler: Handler | null = null;

export function setUnauthorizedHandler(next: Handler | null) {
  handler = next;
}

export function setSessionRefreshHandler(next: Handler | null) {
  refreshHandler = next;
}

/** Ask the app to re-read the session (roles and permissions may have changed). */
export function requestSessionRefresh() {
  refreshHandler?.();
}

/** Called by the API clients on a 403: the permissions on screen may be stale. The session read itself is excluded. */
export function notifyForbidden(path: string) {
  if (path.includes('/auth/')) return;
  refreshHandler?.();
}

/** Called by the API clients on a 401. The login request itself is excluded: a 401 there is "wrong credentials". */
export function notifyUnauthorized(path: string) {
  if (path.includes('/auth/login')) return;
  handler?.();
}
