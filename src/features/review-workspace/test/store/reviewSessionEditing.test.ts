import { describe, expect, it } from 'vitest';
import { isLockOwnedAndActive, reviewSessionActions, reviewSessionReducer, type ReviewSessionState } from '../../store/reviewSessionSlice';

const owned = { lockedBy: 'u1', lockedByName: 'John', acquiredAt: '2026-10-30T10:00:00Z', expiresAt: '2026-10-30T10:30:00Z', isOwnedByCaller: true };

function start(): ReviewSessionState {
  let s = reviewSessionReducer(undefined, reviewSessionActions.sessionStarted({ reviewId: 'R1', rowVersion: 'v1' }));
  s = reviewSessionReducer(s, reviewSessionActions.lockAcquired(owned));
  return s;
}

describe('isLockOwnedAndActive', () => {
  it('stays true after the first edit (status moves locked -> editing)', () => {
    let s = start();
    expect(isLockOwnedAndActive(s)).toBe(true);
    s = reviewSessionReducer(s, reviewSessionActions.markFieldDirty('f1'));
    expect(s.status).toBe('editing');
    expect(isLockOwnedAndActive(s)).toBe(true); // Save Draft / Approve / Reject must remain available
  });

  it('stays true after a successful save and for further edits', () => {
    let s = reviewSessionReducer(start(), reviewSessionActions.markFieldDirty('f1'));
    s = reviewSessionReducer(s, reviewSessionActions.saveSucceeded({ savedAt: 't', rowVersion: 'v2' }));
    expect(isLockOwnedAndActive(s)).toBe(true);
    s = reviewSessionReducer(s, reviewSessionActions.markFieldDirty('f2'));
    expect(isLockOwnedAndActive(s)).toBe(true);
  });

  it('is false without lock ownership or once read-only / terminal', () => {
    expect(isLockOwnedAndActive(reviewSessionReducer(undefined, reviewSessionActions.sessionStarted({ reviewId: 'R1', rowVersion: 'v1' })))).toBe(false);
    expect(isLockOwnedAndActive(reviewSessionReducer(start(), reviewSessionActions.lockReleased()))).toBe(false);
    expect(isLockOwnedAndActive(reviewSessionReducer(start(), reviewSessionActions.lockAcquired({ ...owned, isOwnedByCaller: false })))).toBe(false);
    let s = reviewSessionReducer(start(), reviewSessionActions.markFieldDirty('f1'));
    s = reviewSessionReducer(s, reviewSessionActions.readOnly('expired'));
    expect(isLockOwnedAndActive(s)).toBe(false);
    s = reviewSessionReducer(start(), reviewSessionActions.outcomeCompleted());
    expect(isLockOwnedAndActive(s)).toBe(false);
  });
});
