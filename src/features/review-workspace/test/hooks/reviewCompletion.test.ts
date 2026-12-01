import { describe, expect, it, vi } from 'vitest';
import { QueryClient } from '@tanstack/react-query';

const notify = vi.fn();
vi.mock('@/services/document.service', () => ({ notifyDocumentRepositoryChanged: () => notify() }));

import { COMPLETION_MESSAGES, PENDING_MESSAGES, outcomeErrorMessage, refreshAfterReviewOutcome, reviewQueueUrl } from '../../hooks/reviewCompletion';

describe('completion copy', () => {
  it('uses the V1 messages', () => {
    expect(COMPLETION_MESSAGES.approved).toBe('Document completed successfully.');
    expect(COMPLETION_MESSAGES.rejected).toBe('Document rejected successfully.');
    expect(PENDING_MESSAGES.approved).toBe('Completing Review...');
    expect(PENDING_MESSAGES.rejected).toBe('Rejecting Document...');
  });
});

describe('reviewQueueUrl', () => {
  it('goes to the enterprise Review Queue, not the legacy processing monitor', () => {
    expect(reviewQueueUrl()).toBe('/reviews/queue');
    expect(reviewQueueUrl(null)).toBe('/reviews/queue');
  });
  it('keeps the filter, search and page the reviewer came from', () => {
    expect(reviewQueueUrl('?status=NeedsReview&page=2')).toBe('/reviews/queue?status=NeedsReview&page=2');
  });
});

describe('refreshAfterReviewOutcome', () => {
  it('refreshes the workspace, queue, counts, repository, dashboard and notifies listeners', async () => {
    notify.mockClear();
    const qc = new QueryClient();
    const spy = vi.spyOn(qc, 'invalidateQueries');
    await refreshAfterReviewOutcome(qc, 'R1');
    const keys = spy.mock.calls.map((call: unknown[]) => JSON.stringify((call[0] as { queryKey: unknown }).queryKey));
    expect(keys).toEqual(expect.arrayContaining([
      JSON.stringify(['reviews', 'R1', 'workspace']),
      JSON.stringify(['reviewQueue']),
      JSON.stringify(['reviews']),
      JSON.stringify(['documents']),
      JSON.stringify(['repository']),
      JSON.stringify(['dashboard-summary']),
    ]));
    expect(notify).toHaveBeenCalledTimes(1);
  });
  it('works without a review id', async () => {
    notify.mockClear();
    await refreshAfterReviewOutcome(new QueryClient());
    expect(notify).toHaveBeenCalledTimes(1);
  });
});

describe('outcomeErrorMessage (the server message wins)', () => {
  it('returns null for a success', () => {
    expect(outcomeErrorMessage({ kind: 'approved' }, 'approved')).toBeNull();
    expect(outcomeErrorMessage({ kind: 'rejected' }, 'rejected')).toBeNull();
    expect(outcomeErrorMessage(null, 'approved')).toBeNull();
  });
  it('shows the server detail for a 422 with no field errors', () => {
    expect(outcomeErrorMessage({ kind: 'validation', fieldErrors: [], unmatched: [], detail: 'Document contains unresolved review fields.' }, 'approved'))
      .toBe('Document contains unresolved review fields.');
  });
  it('prefers a specific error message over the detail', () => {
    expect(outcomeErrorMessage({ kind: 'validation', fieldErrors: [], unmatched: [{ message: 'Reason too long.' }], detail: 'x' }, 'rejected')).toBe('Reason too long.');
    expect(outcomeErrorMessage({ kind: 'validation', fieldErrors: [{ message: 'Total is required.' }], unmatched: [] }, 'approved')).toBe('Total is required.');
  });
  it('only falls back to a generic line when the server sent nothing', () => {
    expect(outcomeErrorMessage({ kind: 'validation', fieldErrors: [], unmatched: [] }, 'approved')).toBe('The server could not approve this document.');
    expect(outcomeErrorMessage({ kind: 'error', message: '' }, 'rejected')).toBe('Unable to reject this document.');
  });
  it('explains conflict, lock loss and permission', () => {
    expect(outcomeErrorMessage({ kind: 'conflict', currentStatus: 'Completed' }, 'approved')).toBe('This review is already Completed. Refresh the page.');
    expect(outcomeErrorMessage({ kind: 'conflict' }, 'rejected')).toContain('changed since you opened it');
    expect(outcomeErrorMessage({ kind: 'lock-lost' }, 'approved')).toContain('lock');
    expect(outcomeErrorMessage({ kind: 'forbidden' }, 'rejected')).toBe('You do not have permission to reject this review.');
  });
  it('passes a server error message through unchanged', () => {
    expect(outcomeErrorMessage({ kind: 'error', message: 'Database unavailable.' }, 'approved')).toBe('Database unavailable.');
  });
});
