// S-004R RuntimeAuthorizationVerification: role/permission wiring for review access.
// Verifies: current user, returned role, effective permissions, queue requirement, menu/workspace
// authorization, and the Tenant Administrator access matrix (queue/workspace/approve/reject/assign).
import { render, screen, waitFor, cleanup } from '@testing-library/react';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { configureStore } from '@reduxjs/toolkit';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Provider } from 'react-redux';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import authSlice, { setAuthenticatedUser, type MockUser } from '@/store/authSlice';
import { default as tenantReducer } from '@/store/tenantSlice';
import { reviewSessionReducer } from '../../store/reviewSessionSlice';
import reviewWorkspaceSelectionReducer from '../../store/reviewWorkspaceSelectionSlice';
import { reviewApiHandlers } from '../fixtures/reviewApiHandlers';
import { reviewWorkspaceResponseFixture } from '../fixtures/reviewApiFixtures';
import { AppRoutes } from '@/app/routing/RouteConstants';
import { ReviewQueuePage } from '../../pages/ReviewQueuePage';
import { EnterpriseReviewWorkspacePage } from '../../pages/EnterpriseReviewWorkspacePage';
import { mockUser } from '@/services/mockData';
import {
  REVIEW_PERMISSIONS,
  REVIEW_WORK_ACTIONS,
} from '../../permissions/reviewPermissions';
import { rolePermissions } from '../../permissions/rolePermissions';

const server = setupServer(...reviewApiHandlers);
beforeAll(() => {
  server.listen({ onUnhandledRequest: 'error' });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (globalThis.URL as any).createObjectURL ??= () => 'blob:mock';
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (globalThis.URL as any).revokeObjectURL ??= () => undefined;
  if (typeof globalThis.Worker === 'undefined') {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (globalThis as any).Worker = class {
      postMessage() {}
      terminate() {}
      addEventListener() {}
      removeEventListener() {}
    };
  }
});
afterAll(() => server.close());
afterEach(() => { cleanup(); server.resetHandlers(); });
beforeEach(() => { globalThis.localStorage?.clear?.(); });

const reviewId = reviewWorkspaceResponseFixture.review.reviewId;

function login(user: Partial<MockUser> = {}) {
  const s = configureStore({
    reducer: {
      auth: authSlice,
      tenant: tenantReducer,
      reviewSession: reviewSessionReducer,
      reviewWorkspaceSelection: reviewWorkspaceSelectionReducer,
    },
  });
  s.dispatch(setAuthenticatedUser({ ...mockUser, ...user } as MockUser));
  return s;
}

function mount(store: ReturnType<typeof login>, route: string) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    <Provider store={store}>
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={[route]}>
          <Routes>
            <Route path={AppRoutes.reviewsQueue} element={<ReviewQueuePage />} />
            <Route path={AppRoutes.reviewsWorkspace} element={<EnterpriseReviewWorkspacePage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    </Provider>,
  );
}

const ALL = [...REVIEW_PERMISSIONS];

describe('RuntimeAuthorizationVerification (S-004R)', () => {
  it('current user + returned role: mock login is TenantAdmin', () => {
    expect(mockUser.role).toBe('TenantAdmin');
  });

  it('role mapping: TenantAdmin resolves the full review permission set', () => {
    // THE core wiring: role -> permissions. TenantAdmin must include all six.
    const mapped = rolePermissions('TenantAdmin');
    expect(mapped).toEqual(expect.arrayContaining(ALL));
  });

  it('role mapping: unknown/absent role resolves to empty (deny by default)', () => {
    expect(rolePermissions('Nobody')).toEqual([]);
    expect(rolePermissions(undefined)).toEqual([]);
  });

  it('queue permission requirement: Review.Read gates the queue', () => {
    expect(REVIEW_WORK_ACTIONS.viewQueue).toBe('Review.Read');
  });

  it('menu authorization: TenantAdmin sees the queue (role-mapped permissions)', () => {
    const s = login(); // TenantAdmin, no explicit permissions array
    mount(s, AppRoutes.reviewsQueue);
    // With role mapping, the TenantAdmin must reach the queue content (not the denial message).
    // Syncfusion Skeleton carries role="alert" while loading; deny by TEXT, not by role.
    const alerts = screen.getAllByRole('alert');
    expect(alerts.some((el) => /permission/i.test(el.textContent ?? ''))).toBe(false);
  });

  it('workspace authorization: TenantAdmin opens the workspace with full actions', async () => {
    const s = login();
    mount(s, `/reviews/${reviewId}/workspace`);
    await screen.findByRole('heading', { level: 1 });
    // Approve / Reject / Assign To Me all visible for TenantAdmin (role-mapped full set).
    expect((await screen.findAllByRole('button', { name: /Approve|Reject|Assign/ })).length)
      .toBeGreaterThanOrEqual(3);
  });

  it('permission mismatch: user without permissions is denied the queue', () => {
    const s = login({ role: 'Guest' });
    mount(s, AppRoutes.reviewsQueue);
    expect(screen.getAllByRole('alert').some((el) => /permission/i.test(el.textContent ?? ''))).toBe(true);
  });

  it('permission assignment: explicit permissions array still wins (additive override)', () => {
    const s = login({ permissions: ['Review.Read'] });
    mount(s, AppRoutes.reviewsQueue);
    // Deny by TEXT (Syncfusion Skeleton renders role="alert" while loading).
    expect(screen.getAllByRole('alert').some((el) => /permission/i.test(el.textContent ?? ''))).toBe(false);
    const denied = login({ permissions: [] });
    mount(denied, AppRoutes.reviewsQueue);
    expect(screen.getAllByRole('alert').some((el) => /permission/i.test(el.textContent ?? ''))).toBe(true);
  });
});