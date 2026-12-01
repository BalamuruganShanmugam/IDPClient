// S-009C v1.1 §3: Microsoft / Google sign-in in a popup. The server runs the OAuth code flow; the client only opens the window
// and waits. It listens for the callback page's postMessage and also polls the server, because Microsoft and Google sign-in
// pages can cut the popup's link to this window (Cross-Origin-Opener-Policy), which silences postMessage.
import { API_BASE_URL } from '@/services/apiRoutes';
import { ApiError } from '@/services/apiClient';
import { fetchSignInResult, startSignIn } from './emailSourcesApi';
import { providerRoute, type EmailSourceType } from './emailSourceRules';

export type SignedIn = { connectionId: string; account: string };

export class SignInError extends Error {
  readonly cancelled: boolean;

  constructor(message: string, cancelled = false) {
    super(message);
    this.name = 'SignInError';
    this.cancelled = cancelled;
  }
}

export const POPUP_BLOCKED_MESSAGE = 'Your browser blocked the sign-in window. Allow pop-ups for this site and try again.';
const MESSAGE_TYPE = 'bold-idp-email-sign-in';

type Options = {
  signal?: AbortSignal;
  openWindow?: (url: string, target: string, features: string) => Window | null;
  pollMs?: number;
  timeoutMs?: number;
  clientOrigin?: string;
};

/** Origin of the API server, which serves the callback page. */
export function serverOrigin() {
  try {
    return new URL(API_BASE_URL || window.location.origin).origin;
  } catch {
    return window.location.origin;
  }
}

function popupFeatures() {
  const width = 520;
  const height = 680;
  const left = Math.max(0, Math.round((window.screenX ?? 0) + ((window.outerWidth ?? width) - width) / 2));
  const top = Math.max(0, Math.round((window.screenY ?? 0) + ((window.outerHeight ?? height) - height) / 2));
  return `popup=yes,width=${width},height=${height},left=${left},top=${top}`;
}

/**
 * Opens the provider sign-in and resolves with the new connection. Must be called from a click handler:
 * the window is opened before any await so the browser does not block it.
 */
export async function signInWithPopup(type: EmailSourceType, options: Options = {}): Promise<SignedIn> {
  const open = options.openWindow ?? ((url, target, features) => window.open(url, target, features));
  const popup = open('about:blank', 'bold-idp-email-sign-in', popupFeatures());
  if (!popup) throw new SignInError(POPUP_BLOCKED_MESSAGE);

  let state: string;
  try {
    const started = await startSignIn(providerRoute(type), options.clientOrigin ?? window.location.origin);
    state = started.state;
    popup.location.href = started.authorizationUrl;
  } catch (error) {
    popup.close();
    throw new SignInError(error instanceof Error ? error.message : 'Sign-in could not start.');
  }

  const pollMs = options.pollMs ?? 1000;
  const timeoutMs = options.timeoutMs ?? 5 * 60_000;
  const origin = serverOrigin();

  return new Promise<SignedIn>((resolve, reject) => {
    let settled = false;
    let checking = false;
    const started = Date.now();

    const finish = (outcome: { ok: SignedIn } | { error: SignInError }) => {
      if (settled) return;
      settled = true;
      window.clearInterval(timer);
      window.removeEventListener('message', onMessage);
      options.signal?.removeEventListener('abort', onAbort);
      try { if (!popup.closed) popup.close(); } catch { /* cross-origin window */ }
      if ('ok' in outcome) resolve(outcome.ok); else reject(outcome.error);
    };

    const check = async () => {
      if (settled || checking) return;
      checking = true;
      try {
        const result = await fetchSignInResult(state);
        if (result.status === 'Completed' && result.connectionId && result.account) finish({ ok: { connectionId: result.connectionId, account: result.account } });
        else if (result.status === 'Failed') finish({ error: new SignInError(result.error || 'Sign-in failed.') });
      } catch (error) {
        if (error instanceof ApiError && error.status === 404) finish({ error: new SignInError('The sign-in did not finish on the server. Try again; if it happens again, check the server log for an EmailIntake error.') });
        // Other errors (network blips) are retried on the next tick.
      } finally {
        checking = false;
      }
      if (!settled && Date.now() - started > timeoutMs) finish({ error: new SignInError('Sign-in took too long. Try again.') });
    };

    // Fast path: the callback page posts its result. The server is still asked, so a forged message cannot finish sign-in.
    const onMessage = (event: MessageEvent) => {
      const data = event.data as { type?: string; state?: string } | null;
      if (event.origin !== origin || !data || data.type !== MESSAGE_TYPE || data.state !== state) return;
      void check();
    };

    const onAbort = () => finish({ error: new SignInError('Sign-in was cancelled.', true) });

    window.addEventListener('message', onMessage);
    options.signal?.addEventListener('abort', onAbort);
    const timer = window.setInterval(() => { void check(); }, pollMs);
    if (options.signal?.aborted) onAbort();
  });
}
