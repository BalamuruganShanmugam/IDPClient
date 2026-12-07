import { act, render } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { notifyDocumentRepositoryChanged } from '@/services/document.service';
import {
  LIVE_ACTIVE_POLL_MS, LIVE_IDLE_POLL_MS, LIVE_RECENT_ACTION_WINDOW_MS, markDocumentActivity, nextLivePollDelay,
  reportDocumentStatuses, resetLiveDocumentActivity, subscribeToLiveDocumentRefresh,
} from '@/services/liveDocumentActivity';
import { LiveDocumentUpdates } from './LiveDocumentUpdates';

function mount() {
  const client = new QueryClient();
  const invalidate = vi.spyOn(client, 'invalidateQueries');
  render(<QueryClientProvider client={client}><LiveDocumentUpdates /></QueryClientProvider>);
  const keys = () => invalidate.mock.calls.map(([filters]) => JSON.stringify((filters as { queryKey: unknown }).queryKey));
  return { invalidate, keys };
}

describe('live document activity', () => {
  beforeEach(() => { resetLiveDocumentActivity(); });

  it('polls quickly while a document is queued or processing, slowly otherwise', () => {
    expect(nextLivePollDelay()).toBe(LIVE_IDLE_POLL_MS);
    reportDocumentStatuses([{ status: 'Completed' }, { documentStatus: 'Uploaded' }]);
    expect(nextLivePollDelay()).toBe(LIVE_ACTIVE_POLL_MS);
    reportDocumentStatuses([{ status: 'Completed' }, { status: 'Review Required' }]);
    expect(nextLivePollDelay()).toBe(LIVE_IDLE_POLL_MS);
  });

  it('polls quickly for a while after an upload or reprocess', () => {
    markDocumentActivity(1_000);
    expect(nextLivePollDelay(1_000 + LIVE_RECENT_ACTION_WINDOW_MS - 1)).toBe(LIVE_ACTIVE_POLL_MS);
    expect(nextLivePollDelay(1_000 + LIVE_RECENT_ACTION_WINDOW_MS)).toBe(LIVE_IDLE_POLL_MS);
  });
});

describe('LiveDocumentUpdates', () => {
  beforeEach(() => { resetLiveDocumentActivity(); vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });

  it('refreshes the documents list, pipeline and review queue right after an upload, without a reload', () => {
    const { keys } = mount();
    act(() => { notifyDocumentRepositoryChanged(); });
    expect(keys()).toEqual(expect.arrayContaining(['["documents","repository"]', '["monitoring","pipeline"]', '["reviewQueue"]']));
    // The upload starts the quick heartbeat.
    expect(nextLivePollDelay()).toBe(LIVE_ACTIVE_POLL_MS);
  });

  it('refreshes status views and non-query screens (Home) on each heartbeat', () => {
    const { invalidate, keys } = mount();
    const home = vi.fn();
    subscribeToLiveDocumentRefresh(home);
    act(() => { vi.advanceTimersByTime(LIVE_IDLE_POLL_MS); });
    expect(home).toHaveBeenCalledTimes(1);
    expect(keys()).toContain('["monitoring","pipeline"]');

    // A processing document switches to the quick heartbeat.
    reportDocumentStatuses([{ status: 'Processing' }]);
    invalidate.mockClear();
    act(() => { vi.advanceTimersByTime(LIVE_IDLE_POLL_MS); });
    act(() => { vi.advanceTimersByTime(LIVE_ACTIVE_POLL_MS); });
    expect(home).toHaveBeenCalledTimes(3);
  });

  it('never reloads an open review workspace', () => {
    const { invalidate } = mount();
    act(() => { notifyDocumentRepositoryChanged(); vi.advanceTimersByTime(LIVE_IDLE_POLL_MS); });
    for (const [filters] of invalidate.mock.calls) {
      const { queryKey, exact } = filters as { queryKey: unknown[]; exact?: boolean };
      if (queryKey[0] === 'reviews') expect(exact).toBe(true);
    }
  });
});
