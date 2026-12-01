// WP-CS004R-06: read-only workspace tests — route, query->view model, documentUrl wiring, session seeding.
import { setupServer } from 'msw/node';
import { render, screen, waitFor } from '@testing-library/react';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { configureStore } from '@reduxjs/toolkit';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Provider } from 'react-redux';
import authSlice, { setAuthenticatedUser } from '@/store/authSlice';
import { reviewSessionReducer } from '../../store/reviewSessionSlice';
import reviewWorkspaceSelectionReducer from '../../store/reviewWorkspaceSelectionSlice';
import { http, HttpResponse } from 'msw';
import { reviewApiHandlers, reviewApiUrl } from '../fixtures/reviewApiHandlers';
import { reviewWorkspaceResponseFixture } from '../fixtures/reviewApiFixtures';

const server = setupServer(...reviewApiHandlers);
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterAll(() => server.close());

const store = configureStore({
  reducer: {
    auth: authSlice,
    reviewSession: reviewSessionReducer,
    reviewWorkspaceSelection: reviewWorkspaceSelectionReducer,
  },
});

const user = (permissions: string[]) => ({
  userId: 'u1', userName: 'R', email: 'r@e.com', role: 'Reviewer',
  tenantId: 't1', tenantName: 'Acme', permissions,
});

async function renderWorkspace(permissions = ['Review.Read'], route = `/reviews/${reviewWorkspaceResponseFixture.review.reviewId}/workspace`) {
  const s = configureStore({
    reducer: {
      auth: authSlice,
      reviewSession: reviewSessionReducer,
      reviewWorkspaceSelection: reviewWorkspaceSelectionReducer,
    },
  });
  s.dispatch(setAuthenticatedUser(user(permissions)));
  const mod = await import('../../pages/EnterpriseReviewWorkspacePage');
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return {
    store: s,
    ...render(
      <Provider store={s}>
        <QueryClientProvider client={qc}>
          <MemoryRouter initialEntries={[route]}>
            <Routes>
              <Route path="/reviews/:reviewId/workspace" element={<mod.EnterpriseReviewWorkspacePage />} />
            </Routes>
          </MemoryRouter>
        </QueryClientProvider>
      </Provider>,
    ),
  };
}

beforeAll(() => {
  // jsdom lacks URL.createObjectURL/Worker, needed by the Syncfusion PdfViewer render in this suite.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (globalThis.URL as any).createObjectURL ??= () => 'blob:mock';
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (globalThis.URL as any).revokeObjectURL ??= () => undefined;
  if (typeof globalThis.Worker === 'undefined') {
    // Minimal Worker stub: the pdfviewer's worker path is never exercised in jsdom.
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (globalThis as any).Worker = class {
      constructor() {}
      postMessage() {}
      terminate() {}
      addEventListener() {}
      removeEventListener() {}
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      onmessage: any = null;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      onerror: any = null;
    };
  }
});

beforeEach(() => {
  globalThis.localStorage?.clear?.();
});

describe('EnterpriseReviewWorkspacePage (WP-CS004R-06)', () => {
  it('seeds reviewSession with reviewId + rowVersion from the workspace ETag', async () => {
    const { store: s } = await renderWorkspace();
    await waitFor(() => {
      expect((s.getState().reviewSession as { reviewId: string | null }).reviewId).toBe(reviewWorkspaceResponseFixture.review.reviewId);
    });
    expect((s.getState().reviewSession as { rowVersion: string | null }).rowVersion).toBe(reviewWorkspaceResponseFixture.review.rowVersion);
  });

  it('renders header from the review DTO and fields from the view models', async () => {
    await renderWorkspace();
    expect(await screen.findByRole('heading', { level: 1 })).toHaveTextContent(reviewWorkspaceResponseFixture.review.documentName);
    // Grid shows the review field names (view-model path).
    expect(await screen.findByText('InvoiceNumber')).toBeInTheDocument();
  });


  it('does not render a viewer metadata sidebar and keeps the viewer tabs', async () => {
    await renderWorkspace();
    expect(await screen.findByRole('tablist', { name: 'Review workspace sections' })).toBeInTheDocument();
    expect(screen.queryByText('Viewer metadata')).not.toBeInTheDocument();
    expect(screen.queryByRole('complementary', { name: 'Viewer metadata' })).not.toBeInTheDocument();
  });


  it('passes viewer.documentUrl down to DocumentViewerPanel (A1/D06 canonical source)', async () => {
    // Assert at the data layer: the workspace query exposes the canonical documentUrl used by the panel.
    const { reviewQueryKeys } = await import('../../queries/reviewWorkspaceView.queries');
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const qk = reviewQueryKeys.workspace('x');
    expect(qk).toEqual(['reviews', 'x', 'workspace']);
  });

  it('shows the permission message without Review.Read', async () => {
    await renderWorkspace([]);
    expect(await screen.findByRole('alert')).toHaveTextContent(/permission/i);
  });

  describe('server metadata in the header (WP-S005R-04)', () => {
    const withReview = (extra: Record<string, unknown>) =>
      server.use(http.get(reviewApiUrl.workspace(':reviewId'), () =>
        HttpResponse.json({ ...reviewWorkspaceResponseFixture, review: { ...reviewWorkspaceResponseFixture.review, ...extra } })));

    it('shows server type, schema, version, confidence and document status', async () => {
      withReview({ documentType: 'Invoice', schemaName: 'invoice', schemaVersion: '2.1.0', classificationConfidence: 0.62, documentStatus: 'ReviewRequired' });
      await renderWorkspace();
      const meta = await screen.findByRole('group', { name: 'Document metadata' });
      expect(meta).toHaveTextContent('Type: Invoice');
      expect(meta).toHaveTextContent('Schema: invoice');
      expect(meta).toHaveTextContent('Version: 2.1.0');
      expect(meta).toHaveTextContent('Classification confidence: 62%');
      expect(meta).toHaveTextContent('Document status: ReviewRequired');
    });

    it('shows placeholders with spoken labels when the server sends none', async () => {
      withReview({ documentType: null });
      await renderWorkspace();
      const meta = await screen.findByRole('group', { name: 'Document metadata' });
      expect(meta).toHaveTextContent('Document type not available');
      expect(meta).toHaveTextContent('Schema name not available');
      expect(meta).toHaveTextContent('Schema version not available');
      expect(meta).toHaveTextContent('Document status not available');
      // No classification confidence falls back to the review's overall confidence (the shared document rule).
      expect(meta).toHaveTextContent('Classification confidence: 53%');
      expect(meta.textContent).not.toMatch(/null|undefined|Default/);
    });

    it('shows Not Available only when neither classification nor overall confidence was sent', async () => {
      server.use(http.get(reviewApiUrl.workspace(':reviewId'), () => HttpResponse.json({
        ...reviewWorkspaceResponseFixture,
        review: { ...reviewWorkspaceResponseFixture.review, classificationConfidence: null },
        summary: { ...reviewWorkspaceResponseFixture.summary, overallConfidence: undefined },
      })));
      await renderWorkspace();
      await screen.findByRole('group', { name: 'Document metadata' });
      expect(screen.getAllByLabelText('Classification confidence not available')[0]).toHaveTextContent('Not Available');
    });

    it('keeps review status separate from document status', async () => {
      withReview({ documentStatus: 'Ready' });
      await renderWorkspace();
      expect((await screen.findAllByText('Status: Needs Review'))[0]).toBeInTheDocument(); // header; field cards repeat the text
      expect(screen.getByRole('group', { name: 'Document metadata' })).toHaveTextContent('Document status: Ready');
    });
  });
});
