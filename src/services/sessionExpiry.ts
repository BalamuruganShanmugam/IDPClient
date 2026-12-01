// One place that reacts to an expired or rejected session (HTTP 401). The API client only reports the event; the app
// registers what to do about it (see SessionExpiryBridge). Kept free of store/router imports to avoid import cycles.

type Handler = () => void;
let handler: Handler | null = null;

export function setUnauthorizedHandler(next: Handler | null) {
  handler = next;
}

/** Called by the API clients on a 401. The login request itself is excluded: a 401 there is "wrong credentials". */
export function notifyUnauthorized(path: string) {
  if (path.includes('/auth/login')) return;
  handler?.();
}
