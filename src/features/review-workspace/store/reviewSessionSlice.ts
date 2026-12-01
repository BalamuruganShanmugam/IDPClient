// S-004R review session state — the review-specific slice (lock, draft/dirty, notes, conflicts).
// Isolated from the existing selection-only `reviewWorkspaceSelectionSlice` per Architecture Lock D09.
// Scope: WP-CS004R-01 foundation (state shape + reset on reviewId change). Mutations come with WP-CS004R-07/08.

import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

export type ReviewSessionStatus = 'idle' | 'viewing' | 'locked' | 'editing';

export type ReviewLockState = {
  lockedBy: string;
  lockedByName: string;
  acquiredAt: string;
  expiresAt: string;
  isOwnedByCaller: boolean;
} | null;

export type ReviewSessionReadOnlyCause =
  | 'other-owner' | 'no-permission' | 'assigned-else' | 'terminal' | 'expired';

export type ReviewSessionState = {
  reviewId: string | null;
  status: ReviewSessionStatus;
  readOnlyCause?: ReviewSessionReadOnlyCause;
  lock: ReviewLockState;
  /** rowVersion per open workspace; server-owned opaque value (Architecture Lock §12). */
  rowVersion: string | null;
  dirtyFields: string[];
  notesDirty: boolean;
  lastSavedAt: string | null;
  saving: boolean;
};

const initialSessionState: ReviewSessionState = {
  reviewId: null,
  status: 'idle',
  lock: null,
  rowVersion: null,
  dirtyFields: [],
  notesDirty: false,
  lastSavedAt: null,
  saving: false,
};

/**
 * True while the caller owns the lock and may edit / act. Editing a field moves the status from 'locked' to
 * 'editing', so both must count; checking 'locked' alone disabled every action after the first keystroke.
 */
export function isLockOwnedAndActive(session: Pick<ReviewSessionState, 'status' | 'lock'>): boolean {
  return Boolean(session.lock?.isOwnedByCaller) && (session.status === 'locked' || session.status === 'editing');
}

const reviewSessionSlice = createSlice({
  name: 'reviewSession',
  initialState: initialSessionState,
  reducers: {
    /** Seed/switch workspace. Resets all session state when the reviewId changes. */
    sessionStarted(state, action: PayloadAction<{ reviewId: string; rowVersion: string }>) {
      const sameWorkspace = state.reviewId === action.payload.reviewId;
      if (!sameWorkspace) {
        return {
          ...initialSessionState,
          reviewId: action.payload.reviewId,
          rowVersion: action.payload.rowVersion,
          status: 'viewing',
        };
      }
      // Same workspace: update rowVersion (e.g. after refetch) but never discard dirty edits silently.
      state.rowVersion = action.payload.rowVersion;
    },
    sessionReset() {
      return initialSessionState;
    },
    lockAcquired(state, action: PayloadAction<ReviewLockState>) {
      state.lock = action.payload;
      state.status = action.payload?.isOwnedByCaller ? 'locked' : 'viewing';
    },
    lockReleased(state) {
      state.lock = null;
      state.status = 'viewing';
    },
    /** S-004R §12.5: enter read-only mode with the banner cause. */
    readOnly(state, action: PayloadAction<ReviewSessionReadOnlyCause>) {
      state.readOnlyCause = action.payload;
      state.status = 'viewing';
    },
    /** S-004R (WP-CS004R-09): approve/reject completed — review is terminal, read-only. */
    outcomeCompleted(state) {
      state.status = 'viewing';
      state.readOnlyCause = 'terminal';
      state.dirtyFields = [];
      state.notesDirty = false;
      state.saving = false;
    },
    markFieldDirty(state, action: PayloadAction<string>) {
      if (!state.dirtyFields.includes(action.payload)) {
        state.dirtyFields.push(action.payload);
      }
      state.status = 'editing';
    },
    /** Drop dirty ids that have no value behind them (stale after a remount); real edits are never passed here. */
    clearDirtyFields(state) {
      state.dirtyFields = [];
      if (!state.notesDirty) state.status = state.lock ? 'locked' : 'viewing';
    },
    markNotesDirty(state) {
      state.notesDirty = true;
      state.status = 'editing';
    },
    saveStarted(state) {
      state.saving = true;
    },
    saveSucceeded(state, action: PayloadAction<{ savedAt: string; rowVersion: string; dirtyFieldIds?: string[] }>) {
      state.saving = false;
      state.lastSavedAt = action.payload.savedAt;
      state.rowVersion = action.payload.rowVersion;
      state.dirtyFields = [];
      state.notesDirty = false;
      state.status = state.lock ? 'locked' : 'viewing';
    },
    saveFailed(state) {
      state.saving = false;
    },
  },
});

export const reviewSessionActions = reviewSessionSlice.actions;
export const reviewSessionReducer = reviewSessionSlice.reducer;