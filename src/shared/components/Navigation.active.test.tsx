import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { describe, expect, it, vi } from 'vitest';
import authSlice from '@/store/authSlice';

vi.mock('@/features/review-workspace/api/reviewApi', () => ({
  getReviewQueue: vi.fn().mockResolvedValue({ data: { totalCount: 0 } }),
}));

import { Navigation } from './Navigation';

function activeLabels(path: string) {
  const store = configureStore({ reducer: { auth: authSlice } });
  render(
    <Provider store={store}>
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter initialEntries={[path]}><Navigation /></MemoryRouter>
      </QueryClientProvider>
    </Provider>,
  );
  return Array.from(document.querySelectorAll('a.nav.active')).map((a) => a.textContent?.replace(/\d+$/, '').trim());
}

describe('Navigation active tab', () => {
  it.each([
    ['/documents/repository', ['Documents']],
    ['/documents/DOC1', ['Documents']],
    ['/documents/DOC1/viewer', ['Documents']],
    ['/documents/upload', ['Documents']],
    ['/reviews/queue', ['Review']],
    ['/reviews/R1/workspace', ['Review']],
    ['/documents/DOC1/review', ['Review']],
    ['/reviews/R1/workspace?x=1', ['Review']],
    ['/review/queue', ['Review']],
    ['/review/workbench', ['Review']],
    ['/review/workbench/DOC1', ['Review']],
    ['/review/approvals', ['Review']],
    ['/documents/DOC1/review/extra', ['Review']],
    ['/documents/DOC1/reviewed', ['Documents']],
    ['/dashboard', ['Home']],
  ])('%s highlights %j', (path, expected) => {
    expect(activeLabels(path)).toEqual(expected);
    document.body.innerHTML = '';
  });
  void screen;
});
