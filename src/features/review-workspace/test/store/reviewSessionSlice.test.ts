// WP-CS004R-01: reviewSession slice foundation tests (Lock D09: review state isolated from selection state).
import { describe, expect, it } from 'vitest';
import { reviewSessionReducer, reviewSessionActions, type ReviewSessionState } from '../../store/reviewSessionSlice';

const start = (reviewId = 'r-1', rowVersion = 'AAAA') =>
  reviewSessionReducer(undefined, reviewSessionActions.sessionStarted({ reviewId, rowVersion }));

describe('reviewSessionSlice', () => {
  it('starts idle and resets on sessionStarted with a new reviewId', () => {
    const s = start('r-1', 'v1');
    expect(s.reviewId).toBe('r-1');
    expect(s.status).toBe('viewing');
    expect(s.rowVersion).toBe('v1');
    expect(s.dirtyFields).toEqual([]);
    expect(s.lock).toBeNull();
  });

  it('updates rowVersion on the same workspace without discarding dirty edits', () => {
    let s = start('r-1', 'v1');
    s = reviewSessionReducer(s, reviewSessionActions.markFieldDirty('f1'));
    s = reviewSessionReducer(s, reviewSessionActions.sessionStarted({ reviewId: 'r-1', rowVersion: 'v2' }));
    expect(s.rowVersion).toBe('v2');
    expect(s.dirtyFields).toEqual(['f1']);
  });

  it('wipes all session state when switching to a different reviewId', () => {
    let s = start('r-1', 'v1');
    s = reviewSessionReducer(s, reviewSessionActions.markFieldDirty('f1'));
    s = reviewSessionReducer(s, reviewSessionActions.sessionStarted({ reviewId: 'r-2', rowVersion: 'v9' }));
    expect(s.reviewId).toBe('r-2');
    expect(s.dirtyFields).toEqual([]);
    expect(s.rowVersion).toBe('v9');
  });

  it('tracks lock acquisition and release', () => {
    let s = start();
    const lock = {
      lockedBy: 'u1',
      lockedByName: 'Reviewer One',
      acquiredAt: '2026-10-21T10:00:00.000Z',
      expiresAt: '2026-10-21T10:05:00.000Z',
      isOwnedByCaller: true,
    };
    s = reviewSessionReducer(s, reviewSessionActions.lockAcquired(lock));
    expect(s.status).toBe('locked');
    s = reviewSessionReducer(s, reviewSessionActions.lockReleased());
    expect(s.lock).toBeNull();
    expect(s.status).toBe('viewing');
  });

  it('marks fields and notes dirty exactly once', () => {
    let s = start();
    s = reviewSessionReducer(s, reviewSessionActions.markFieldDirty('f1'));
    s = reviewSessionReducer(s, reviewSessionActions.markFieldDirty('f1'));
    s = reviewSessionReducer(s, reviewSessionActions.markNotesDirty());
    expect(s.dirtyFields).toEqual(['f1']);
    expect(s.notesDirty).toBe(true);
    expect(s.status).toBe('editing');
  });

  it('save flow: saving flag, then success clears dirty state and adopts the new rowVersion', () => {
    let s = start();
    s = reviewSessionReducer(s, reviewSessionActions.markFieldDirty('f1'));
    s = reviewSessionReducer(s, reviewSessionActions.saveStarted());
    expect(s.saving).toBe(true);
    s = reviewSessionReducer(
      s,
      reviewSessionActions.saveSucceeded({ savedAt: '2026-10-21T10:01:00.000Z', rowVersion: 'v2' }),
    );
    expect(s.saving).toBe(false);
    expect(s.dirtyFields).toEqual([]);
    expect(s.rowVersion).toBe('v2');
    expect(s.lastSavedAt).toBe('2026-10-21T10:01:00.000Z');
  });

  it('saveFailed returns to editing state without clearing dirty fields', () => {
    let s = start();
    s = reviewSessionReducer(s, reviewSessionActions.markFieldDirty('f1'));
    s = reviewSessionReducer(s, reviewSessionActions.saveStarted());
    s = reviewSessionReducer(s, reviewSessionActions.saveFailed());
    expect(s.saving).toBe(false);
    expect(s.dirtyFields).toEqual(['f1']);
  });

  it('sessionReset returns to the pristine idle state', () => {
    let s = reviewSessionReducer(start(), reviewSessionActions.markNotesDirty()) as ReviewSessionState;
    s = reviewSessionReducer(s, reviewSessionActions.sessionReset());
    expect(s).toEqual({
      reviewId: null,
      status: 'idle',
      lock: null,
      rowVersion: null,
      dirtyFields: [],
      notesDirty: false,
      lastSavedAt: null,
      saving: false,
    });
  });
});