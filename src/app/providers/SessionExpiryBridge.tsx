import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { AppRoutes } from '@/app/routing/RouteConstants';
import { clearSession, refreshSession } from '@/services/auth.service';
import { readAuthToken } from '@/services/httpBase';
import { setUnauthorizedHandler } from '@/services/sessionExpiry';
import { clearAuthenticatedUser, setAuthenticatedUser } from '@/store/authSlice';
import { clearActiveTenant, setActiveTenant } from '@/store/tenantSlice';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { useStore } from 'react-redux';
import type { RootState } from '@/store';
import { keepTestRole } from '@/app/access/testRoleSwitch';

/**
 * On a 401 while signed in: clear the session and go to the Session Expired page. Parallel 401s act once.
 * When a signed-in session starts (sign-in or a browser refresh), re-read the user from the server once so role and
 * permission changes made by an administrator apply; an expired token ends in the same 401 flow.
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
    refreshSession()
      .then((session) => {
        // Ignore a late answer when the session ended meanwhile (a 401 elsewhere, or sign-out).
        if (cancelled || handled || !session || !readAuthToken()) return;
        dispatch(setAuthenticatedUser(keepTestRole(store.getState().auth.user, session.user)));
        dispatch(setActiveTenant(session.tenant));
      })
      .catch(() => undefined);

    return () => {
      cancelled = true;
      setUnauthorizedHandler(null);
    };
  }, [authenticated, dispatch, navigate, store]);

  return null;
}
