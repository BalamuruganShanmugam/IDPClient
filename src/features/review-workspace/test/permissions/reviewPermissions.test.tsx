// WP-CS004R-04: permissions tests.
import { describe, expect, it } from 'vitest';
import { renderHook } from '@testing-library/react';
import { configureStore, type Store } from '@reduxjs/toolkit';
import { Provider } from 'react-redux';
import authSlice, { setAuthenticatedUser } from '@/store/authSlice';
import {
  hasPermission,
  REVIEW_PERMISSIONS,
  REVIEW_WORK_ACTIONS,
} from '../../permissions/reviewPermissions';
import { usePermissions } from '../../permissions/usePermissions';
import { toPermissionMessage } from '../../permissions/permissionErrors';
import { ReviewApiError } from '../../api/reviewHttpClient';

const user = (permissions?: string[]) => ({
  userId: 'u1',
  userName: 'Reviewer One',
  email: 'r1@example.com',
  role: 'Reviewer',
  tenantId: 't1',
  tenantName: 'Acme',
  ...(permissions ? { permissions } : {}),
});

function storeWith(permissions?: string[], role?: string) {
  const s = configureStore({ reducer: { auth: authSlice } });
  s.dispatch(setAuthenticatedUser(role ? { ...user(permissions), role } : user(permissions)));
  return s;
}

function render(s: Store) {
  return renderHook(() => usePermissions(), { wrapper: ({ children }) => <Provider store={s}>{children}</Provider> });
}

describe('reviewPermissions (WP-CS004R-04)', () => {
  it('defines exactly the seven server permissions', () => {
    expect(REVIEW_PERMISSIONS).toHaveLength(7);
    expect(REVIEW_PERMISSIONS).toContain('Review.Override');
    expect(REVIEW_PERMISSIONS).toContain('Review.ForceUnlock');
  });

  it('hasPermission: absent array -> false everywhere', () => {
    for (const p of REVIEW_PERMISSIONS) expect(hasPermission(undefined, p)).toBe(false);
    expect(hasPermission([], 'Review.Read')).toBe(false);
  });

  it('hasPermission: positive and negative', () => {
    expect(hasPermission(['Review.Read', 'Review.Work'], 'Review.Read')).toBe(true);
    expect(hasPermission(['Review.Read'], 'Review.Work')).toBe(false);
  });

  it('maps every review action to a permission', () => {
    expect(REVIEW_WORK_ACTIONS.reassignLocked).toBe('Review.Manage');
    expect(REVIEW_WORK_ACTIONS.forceUnlock).toBe('Review.ForceUnlock');
  });
});

describe('usePermissions (WP-CS004R-04)', () => {
  it('role-maps a Reviewer with no explicit permissions: Read+Work granted, Assign denied', () => {
    const { result } = render(storeWith(undefined));
    // Reviewer role maps to ['Review.Read','Review.Work']; assignment stays denied.
    expect(result.current.permissions).toEqual(['Review.Read', 'Review.Work']);
    expect(result.current.canRead).toBe(true);
    expect(result.current.canWork).toBe(true);
    expect(result.current.canAssign).toBe(false);
  });

  it('denies all for an unknown role with no explicit permissions', () => {
    const { result } = render(storeWith(undefined, 'Nobody'));
    expect(result.current.permissions).toEqual([]);
    expect(result.current.canRead).toBe(false);
    expect(result.current.canAssign).toBe(false);
  });

  it('reflects the six permissions when present', () => {
    const { result } = render(storeWith([...REVIEW_PERMISSIONS]));
    expect(result.current.canRead).toBe(true);
    expect(result.current.canWork).toBe(true);
    expect(result.current.canAssign).toBe(true);
    expect(result.current.canManage).toBe(true);
    expect(result.current.canAudit).toBe(true);
    expect(result.current.canForceUnlock).toBe(true);
    expect(result.current.canAction('reassignLocked')).toBe(true);
  });

  it('partial permissions deny the rest', () => {
    const { result } = render(storeWith(['Review.Read']));
    expect(result.current.canRead).toBe(true);
    expect(result.current.canAction('approve')).toBe(false);
  });
});

describe('toPermissionMessage (WP-CS004R-04)', () => {
  it('403 -> named-action message', () => {
    const e = new ReviewApiError(403, { type: 'x', title: 'Forbidden', status: 403 }, undefined);
    expect(toPermissionMessage(e, 'approve')).toBe('You do not have permission to approve this review.');
  });

  it('other statuses keep their message', () => {
    const e = new ReviewApiError(409, { type: 'x', title: 'Conflict', status: 409 }, undefined);
    expect(toPermissionMessage(e, 'approve')).toBe('Conflict');
  });
});