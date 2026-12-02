import { act, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import authReducer, { setAuthenticatedUser } from '@/store/authSlice';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/services/document.service', () => ({
  getDashboardDocuments: vi.fn(),
  subscribeToDocumentRepositoryChanges: vi.fn(() => () => undefined),
}));
vi.mock('@/services/analytics.service', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/services/analytics.service')>()),
  fetchAnalyticsSummary: vi.fn(async () => ({ range: '7d', documentsToday: 1, documentsYesterday: 1, stpRate: 50, stpRatePrevious: 50, waitingForReview: 0, estimatedReviewMinutes: 0, averageTimeToCompleteSeconds: 10, averageTimeToCompleteSecondsPrevious: 10, classifierAccuracy: 90, fieldAccuracy: 90, documentsWithoutCorrections: 1, generatedAt: '' })),
  fetchTimeseries: vi.fn(async () => ({ metric: 'documents', range: '7d', interval: 'day', points: [] })),
}));
vi.mock('@/services/monitor.service', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/services/monitor.service')>()),
  fetchPipeline: vi.fn(async () => []),
}));

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { getDashboardDocuments } from '@/services/document.service';
import { DashboardPage } from './DashboardPage';

const UPLOAD = 'Drop documents here or click to upload';

beforeEach(() => {
  vi.mocked(getDashboardDocuments).mockReset();
  vi.mocked(getDashboardDocuments).mockResolvedValue([]);
});

const PERMS: Record<string, string[]> = {
  TenantAdmin: ['Admin.Audit.Read', 'Admin.Users.Manage', 'Review.Assign', 'Review.Audit.Read', 'Review.ForceUnlock', 'Review.Manage', 'Review.Read', 'Review.Work', 'Schema.Manage', 'Schema.Read'],
  SchemaDesigner: ['Schema.Manage', 'Schema.Read'],
  DocumentProcessor: [],
  ManualReviewOperator: ['Review.Read', 'Review.Work'],
  ProcessingSupervisor: ['Review.Assign', 'Review.Audit.Read', 'Review.Read', 'Review.Work'],
};

async function renderAs(...roles: string[]) {
  const store = configureStore({ reducer: { auth: authReducer } });
  const permissions = Array.from(new Set(roles.flatMap((r) => PERMS[r])));
  store.dispatch(setAuthenticatedUser({ userId: 'u', userName: 'Asha', email: 'a@b.c', role: roles[0], roles, permissions, tenantId: 't', tenantName: 'T' }));
  render(<Provider store={store}><QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MemoryRouter><DashboardPage /></MemoryRouter></QueryClientProvider></Provider>);
  expect(await screen.findByRole('heading', { name: 'Welcome, Asha' })).toBeInTheDocument();
}

const BLOCK_OF: Record<string, string> = {
  'Documents today': 'Key figures', [UPLOAD]: 'Upload', 'Pipeline right now': 'Pipeline right now',
  'Needs your attention': 'Needs your attention', 'Documents per day': 'Documents per day',
};
/** True when the block can be used. A block the roles do not allow is not rendered. */
const has = (text: string) => {
  const block = screen.queryByRole('region', { name: BLOCK_OF[text] ?? text });
  return block !== null;
};

describe('Dashboard sections by role', () => {
  it('Tenant Administrator sees everything and the Schemas card', async () => {
    await renderAs('TenantAdmin');
    for (const text of ['Pipeline right now', 'Needs your attention', 'Documents per day', 'Documents today', UPLOAD]) expect(has(text)).toBe(true);
    expect(screen.getByRole('link', { name: 'Open schemas' })).toHaveAttribute('href', '/admin/schemas');
  });

  it('Schema Designer sees the Schemas card and the pipeline', async () => {
    await renderAs('SchemaDesigner');
    expect(screen.getByRole('link', { name: 'Open schemas' })).toBeInTheDocument();
    expect(has('Pipeline right now')).toBe(true);
    for (const text of ['Needs your attention', 'Documents today', UPLOAD]) expect(has(text)).toBe(false);
  });

  it('Document Processor sees upload, KPIs and pipeline', async () => {
    await renderAs('DocumentProcessor');
    for (const text of [UPLOAD, 'Documents today', 'Pipeline right now']) expect(has(text)).toBe(true);
    expect(has('Needs your attention')).toBe(false);
    expect(screen.queryByRole('link', { name: 'Open schemas' })).toBeNull();
  });

  it('Manual Review Operator sees the attention list only', async () => {
    await renderAs('ManualReviewOperator');
    expect(has('Needs your attention')).toBe(true);
    for (const text of ['Documents per day', 'Pipeline right now', UPLOAD]) expect(has(text)).toBe(false);
  });

  it('Processing Supervisor sees monitoring sections', async () => {
    await renderAs('ProcessingSupervisor');
    for (const text of ['Documents today', 'Pipeline right now', 'Needs your attention', 'Documents per day']) expect(has(text)).toBe(true);
    expect(has(UPLOAD)).toBe(false);
    expect(screen.queryByRole('link', { name: 'Open schemas' })).toBeNull();
  });

  it('updates at once when the signed-in roles change (for example the test role switch)', async () => {
    const store = configureStore({ reducer: { auth: authReducer } });
    store.dispatch(setAuthenticatedUser({ userId: 'u', userName: 'Asha', email: 'a@b.c', role: 'TenantAdmin', roles: ['TenantAdmin'], permissions: PERMS.TenantAdmin, tenantId: 't', tenantName: 'T' }));
    render(<Provider store={store}><QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MemoryRouter><DashboardPage /></MemoryRouter></QueryClientProvider></Provider>);
    expect(await screen.findByRole('heading', { name: 'Welcome, Asha' })).toBeInTheDocument();
    expect(has('Documents per day')).toBe(true);
    act(() => { store.dispatch(setAuthenticatedUser({ userId: 'u', userName: 'Asha', email: 'a@b.c', role: 'ManualReviewOperator', roles: ['ManualReviewOperator'], permissions: PERMS.ManualReviewOperator, tenantId: 't', tenantName: 'T' })); });
    expect(has('Needs your attention')).toBe(true);
    for (const text of ['Documents per day', 'Pipeline right now', 'Documents today', UPLOAD]) expect(has(text)).toBe(false);
  });

  it('blocks the roles do not allow are removed', async () => {
    await renderAs('ManualReviewOperator');
    for (const name of ['Schemas', 'Key figures', 'Upload', 'Pipeline right now', 'Documents per day']) {
      expect(screen.queryByRole('region', { name })).toBeNull();
    }
    expect(screen.queryByText(UPLOAD)).toBeNull();
    expect(screen.queryByRole('link', { name: 'Open schemas' })).toBeNull();
  });

  it('an invited user with several roles sees the sections of all of them', async () => {
    await renderAs('ManualReviewOperator', 'DocumentProcessor');
    for (const text of [UPLOAD, 'Documents today', 'Pipeline right now', 'Needs your attention']) expect(has(text)).toBe(true);
    expect(has('Documents per day')).toBe(false);
    expect(screen.queryByRole('link', { name: 'Open schemas' })).toBeNull();
  });
});
