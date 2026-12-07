import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { AppRoutes } from '@/app/routing/RouteConstants';
import { clearSession, refreshSession } from '@/services/auth.service';
import { readAuthToken } from '@/services/httpBase';
import { setSessionRefreshHandler, setUnauthorizedHandler } from '@/services/sessionExpiry';
import { clearAuthenticatedUser, setAuthenticatedUser } from '@/store/authSlice';
import { clearActiveTenant, setActiveTenant } from '@/store/tenantSlice';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { useStore } from 'react-redux';
import type { RootState } from '@/store';
import { keepTestRole } from '@/app/access/testRoleSwitch';

/** How often the signed-in user is re-read from the server. */
export const SESSION_REFRESH_INTERVAL_MS = 5 * 60 * 1000;

/**
 * On a 401 while signed in: clear the session and go to the Session Expired page. Parallel 401s act once.
 * While signed in, re-read the user from the server so role and permission changes made by an administrator apply
 * without a reload: when the session starts (sign-in or a browser refresh), when the window regains focus, every
 * 5 minutes, after a 403, and when asked (requestSessionRefresh, e.g. after an admin saves their own user). A refresh
 * never signs out; a page whose access was removed shows Unauthorized through its guard. An expired token ends in the
 * same 401 flow.
 */
export function SessionExpiryBridge() {
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const store = useStore<RootState>();
  const authenticated = useAppSelector((state) => state.auth.status === 'authenticated');

  useEffect(() => {
    if (!authenticated) {
      setUnauthorizedHandler(null);
      return undefined;
    }
    let handled = false;
    setUnauthorizedHandler(() => {
      if (handled) return;
      handled = true;
      clearSession();
      dispatch(clearAuthenticatedUser());
      dispatch(clearActiveTenant());
      navigate(AppRoutes.sessionExpired, { replace: true });
    });

    let cancelled = false;
    let inFlight = false;
    const refresh = () => {
      // One read at a time: parallel 403s or a focus during a read add nothing.
      if (inFlight || cancelled || handled) return;
      inFlight = true;
      refreshSession()
        .then((session) => {
          // Ignore a late answer when the session ended meanwhile (a 401 elsewhere, or sign-out).
          if (cancelled || handled || !session || !readAuthToken()) return;
          dispatch(setAuthenticatedUser(keepTestRole(store.getState().auth.user, session.user)));
          dispatch(setActiveTenant(session.tenant));
        })
        .catch(() => undefined)
        .finally(() => {
          inFlight = false;
        });
    };
    setSessionRefreshHandler(refresh);
    refresh();
    window.addEventListener('focus', refresh);
    const timer = window.setInterval(refresh, SESSION_REFRESH_INTERVAL_MS);

    return () => {
      cancelled = true;
      setUnauthorizedHandler(null);
      setSessionRefreshHandler(null);
      window.removeEventListener('focus', refresh);
      window.clearInterval(timer);
    };
  }, [authenticated, dispatch, navigate, store]);

  return null;
}
