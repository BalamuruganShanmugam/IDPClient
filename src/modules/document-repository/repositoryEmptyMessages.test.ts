import { describe, expect, it } from 'vitest';
import { REPOSITORY_EMPTY_MESSAGES } from './types';

describe('REPOSITORY_EMPTY_MESSAGES', () => {
  it('has a distinct message for every status filter', () => {
    expect(Object.keys(REPOSITORY_EMPTY_MESSAGES)).toEqual(['All', 'Processing', 'Ready', 'ReviewRequired', 'InReview', 'Rejected', 'Completed', 'Failed']);
    expect(new Set(Object.values(REPOSITORY_EMPTY_MESSAGES).map((m) => m.title)).size).toBe(7); // Ready (historical) shares the Review Required copy
    expect(REPOSITORY_EMPTY_MESSAGES.Failed.title).toBe('No failed documents.');
  });
});
