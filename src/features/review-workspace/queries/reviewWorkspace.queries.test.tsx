import type { ReactNode } from 'react';
import { renderHook } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../services/reviewWorkspace.service', () => ({
  fetchReviewWorkspace: vi.fn(),
}));

import { fetchReviewWorkspace } from '../services/reviewWorkspace.service';
import { reviewWorkspaceQueryKeys, useReviewWorkspaceQuery } from './reviewWorkspace.queries';

const mockedFetchReviewWorkspace = vi.mocked(fetchReviewWorkspace);

function createWrapper() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

beforeEach(() => {
  mockedFetchReviewWorkspace.mockReset();
});

describe('reviewWorkspaceQueryKeys', () => {
  it('builds a stable query key', () => {
    expect(reviewWorkspaceQueryKeys.workspace('DOC001')).toEqual(['review-workspace', 'DOC001']);
  });
});

describe('useReviewWorkspaceQuery', () => {
  it('is disabled when the document id is missing', () => {
    const { result } = renderHook(() => useReviewWorkspaceQuery(undefined), { wrapper: createWrapper() });

    expect(result.current.fetchStatus).toBe('idle');
    expect(mockedFetchReviewWorkspace).not.toHaveBeenCalled();
  });
});
