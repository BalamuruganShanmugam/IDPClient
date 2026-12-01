import { describe, expect, it } from 'vitest';
import { QUEUE_EMPTY_MESSAGES } from './queueExperience';

describe('QUEUE_EMPTY_MESSAGES', () => {
  it('has a filter-specific message for every queue tab', () => {
    expect(Object.keys(QUEUE_EMPTY_MESSAGES)).toEqual(['NeedsReview', 'InReview', 'Approved', 'Rejected', 'MyWork']);
    expect(QUEUE_EMPTY_MESSAGES.Approved.title).toBe('No completed documents yet.');
    expect(QUEUE_EMPTY_MESSAGES.Rejected.title).toBe('No rejected documents.');
    expect(new Set(Object.values(QUEUE_EMPTY_MESSAGES).map((m) => m.title)).size).toBe(5);
  });
});
