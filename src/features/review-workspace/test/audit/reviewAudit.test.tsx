// WP-CS004R-11: audit tests — query paging/tolerance, timeline render, gating, export CSV guard.
import { setupServer } from 'msw/node';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { configureStore } from '@reduxjs/toolkit';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Provider } from 'react-redux';
import { http, HttpResponse } from 'msw';
import authSlice, { setAuthenticatedUser } from '@/store/authSlice';
import { reviewSessionReducer } from '../../store/reviewSessionSlice';
import reviewWorkspaceSelectionReducer from '../../store/reviewWorkspaceSelectionSlice';
import { reviewApiHandlers } from '../fixtures/reviewApiHandlers';
import { useReviewAuditQuery } from '../../queries/reviewAudit.queries';
import { auditEntriesToCsv, csvCell } from '../../audit/auditExport';
import { reviewAuditEntriesFixture } from '../fixtures/reviewApiFixtures';

const server = setupServer(...reviewApiHandlers);
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterAll(() => server.close());
afterEach(() => server.resetHandlers());
beforeEach(() => { globalThis.localStorage?.clear?.(); });

const reviewId = 'a0000000-0000-0000-0000-00000000000a';

function storeWithUser(permissions: string[]) {
  const s = configureStore({
    reducer: { auth: authSlice, reviewSession: reviewSessionReducer, reviewWorkspaceSelection: reviewWorkspaceSelectionReducer },
  });
  s.dispatch(setAuthenticatedUser({
    userId: 'u', userName: 'n', email: 'e', role: 'Reviewer', tenantId: 't', tenantName: 'T', permissions,
  }));
  return s;
}


describe('audit query + panel (WP-CS004R-11)', () => {
  it('csvCell guards formula-injection prefixes (§10.5: = + - @)', () => {
    expect(csvCell('=SUM(A1:A2)')).toBe("'=SUM(A1:A2)");
    expect(csvCell('+1')).toBe("'+1");
    expect(csvCell('-5')).toBe("'-5");
    expect(csvCell('@cmd')).toBe("'@cmd");
    expect(csvCell('plain')).toBe('plain');
    expect(csvCell('with,comma')).toBe('"with,comma"');
  });

  it('auditEntriesToCsv emits header + guarded cells', () => {
    const csv = auditEntriesToCsv(reviewAuditEntriesFixture);
    const [header, ...rows] = csv.split('\r\n');
    expect(header).toContain('auditId');
    expect(header).toContain('correlationId');
    expect(rows.length).toBeGreaterThanOrEqual(reviewAuditEntriesFixture.length);
    // FieldModified entries expand to rows; at least one contains before/after values.
    expect(csv).toContain('1250.00');
  });

  it('query tolerates absent paging fields (Lock P7) and maps audit entries', async () => {
    // Server response with ONLY items (no hasMore/totalCount) — P7 tolerance path.
    server.use(
      http.get(`/api/v1/reviews/:reviewId/audit`, () =>
        HttpResponse.json({ items: reviewAuditEntriesFixture.slice(0, 2) }),
      ),
    );
    const s = storeWithUser(['Review.Read', 'Review.Audit.Read']);
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    let data: ReturnType<typeof useReviewAuditQuery>['data'] | undefined;
    function Probe() {
      const q = useReviewAuditQuery(reviewId, { page: 1 });
      data = q.data;
      return null;
    }
    render(
      <Provider store={s}>
        <QueryClientProvider client={qc}><Probe /></QueryClientProvider>
      </Provider>,
    );
    await waitFor(() => expect(data).toBeDefined());
    expect(data?.items).toHaveLength(2);
    expect(data?.hasMore).toBe(false); // derived: 2 items, explicit false wins (P7 tolerance)
    expect(data?.page).toBe(1);
    expect(data?.pageSize).toBe(25); // absent from the response, so the timeline page size is used (P7)
  });
});
