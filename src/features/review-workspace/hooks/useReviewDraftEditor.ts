// S-004R review draft editing hook (WP-CS004R-08). Client spec §8 editing + §22 concurrency.
// Editing is gated on lock ownership (§12.5); dirty map lives in reviewSession (Lock D09);
// Save Draft sends rowVersion in the body — If-Match is never sent (Lock §12).
// Two quick saves from the same client are serialized (§22): one save in flight at a time.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { saveReviewDraft } from '../api/reviewApi';
import type { FieldChange, RowOperation } from '../types/review';
import { ReviewApiError } from '../api/reviewHttpClient';
import { newCorrelationId } from '../api/reviewHttpClient';
import { reviewQueryKeys } from '../queries/reviewWorkspaceView.queries';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import type { RootState } from '@/store';
import { isLockOwnedAndActive, reviewSessionActions } from '../store/reviewSessionSlice';

export type DraftSaveOutcome =
  | { kind: 'saved'; savedAt: string; rowVersion: string }
  | { kind: 'validation'; fieldErrors: Array<{ field: string; message: string; code: string }> } // 422 §14
  | { kind: 'conflict'; currentStatus?: string } // 409 state-conflict §22
  | { kind: 'lock-lost' } // 423 §12.6
  | { kind: 'forbidden' } // 403 §12.7
  | { kind: 'error'; message: string };

export type DraftEditor = {
  canEdit: boolean;
  dirtyFieldIds: string[];
  /** Values typed so far, keyed by fieldId. Render these over the server values so typing is visible. */
  draftValues: Record<string, string | null>;
  isDirty: boolean;
  saving: boolean;
  setFieldValue: (fieldId: string, fieldName: string, value: string | null) => void;
  /** V1 Validate: the reviewer confirms the current value is correct. Saved with the draft. */
  validateField: (fieldId: string, currentValue: string | null) => void;
  /** Unsaved review action per field, so progress can reflect Validated / Corrected before the save. */
  pendingActions: Record<string, 'Validate' | 'Edit'>;
  /** Unsaved plus already-saved actions. A saved Validate/Edit stays resolved even if the server still reports NeedsReview. */
  resolvedActions: Record<string, 'Validate' | 'Edit'>;
  clearDirty: (fieldId: string) => void;
  /** Saves the typed values; `rowOperations` also adds or deletes table rows in the same call. */
  save: (rowOperations?: RowOperation[]) => Promise<DraftSaveOutcome | null>;
  /** Field errors from the last 422, keyed by fieldId ('fields[Name]' -> row). */
  fieldErrors: Record<string, string>;
};

/** Map ProblemDetails errors[].field ('fields[TotalAmount]' or 'TotalAmount') to a raw field key. */
export function mapFieldErrorKey(problemField: string): string {
  const m = problemField.match(/^fields\[(.+)\]$/);
  return m ? m[1] : problemField;
}

export function useReviewDraftEditor(reviewId: string | undefined): DraftEditor {
  const dispatch = useAppDispatch();
  const queryClient = useQueryClient();
  const session = useAppSelector((state: RootState) => state.reviewSession);
  const canEdit = isLockOwnedAndActive(session);
  const saving = session.saving;
  const savingRef = useRef(false);

  // Typed values live in state (so every keystroke re-renders) and are mirrored in a ref (so save() reads the
  // latest value without a stale closure). A ref alone never re-rendered, so typed text was never shown.
  const [draftValues, setDraftValues] = useState<Record<string, string | null>>({});
  const dirtyOverridesRef = useRef<Record<string, string | null>>({});
  const actionsRef = useRef<Record<string, 'Validate' | 'Edit'>>({});
  const [pendingActions, setPendingActions] = useState<Record<string, 'Validate' | 'Edit'>>({});
  const [savedActions, setSavedActions] = useState<Record<string, 'Validate' | 'Edit'>>({});
  useEffect(() => {
    setSavedActions({});
    dirtyOverridesRef.current = {};
    actionsRef.current = {};
    setPendingActions({});
    setDraftValues({});
  }, [reviewId]);
  const lastFieldErrorsRef = useRef<Record<string, string>>({});

  const saveMutation = useMutation({
    mutationFn: async ({ changes, rowOperations }: { changes: FieldChange[]; rowOperations?: RowOperation[] }) => {
      if (!reviewId) throw new Error('reviewId is required');
      return saveReviewDraft(reviewId, {
        modifiedFields: changes,
        ...(rowOperations && rowOperations.length > 0 ? { rowOperations } : {}),
        notes: undefined,
        rowVersion: session.rowVersion ?? '',
        correlationId: newCorrelationId(),
      });
    },
  });

  const save = useCallback(async (rowOperations?: RowOperation[]): Promise<DraftSaveOutcome | null> => {
    // §22: serialize — one save in flight at a time.
    if (savingRef.current) return null;
    // Only fields we hold a typed value for (dirty ids can outlive a remount, their values cannot).
    const dirty = session.dirtyFields.filter((fieldId) => fieldId in dirtyOverridesRef.current);
    if (!reviewId) return null;
    if (dirty.length === 0 && !rowOperations?.length) {
      // Nothing real to send. A leftover id the editor holds no value for would otherwise stay "unsaved" forever
      // (Save could never clear it), so drop it now.
      if (session.dirtyFields.length > 0) dispatch(reviewSessionActions.clearDirtyFields());
      return null;
    }
    savingRef.current = true;
    dispatch(reviewSessionActions.saveStarted());
    try {
      const changes: FieldChange[] = dirty.map((fieldId) => {
        const value = dirtyOverridesRef.current[fieldId] ?? null;
        // A validated field confirms its current value: action Validate, no value needed. Without an action the server requires a
        // fieldValue (400 otherwise), so an edited field always sends a string; clearing it sends "".
        return actionsRef.current[fieldId] === 'Validate'
          ? { fieldId, fieldValue: value, action: 'Validate' as const }
          : { fieldId, fieldValue: value ?? '' };
      });
      const savedNow: Record<string, 'Validate' | 'Edit'> = {};
      for (const fieldId of dirty) savedNow[fieldId] = actionsRef.current[fieldId] ?? 'Edit';
      const res = await saveMutation.mutateAsync({ changes, rowOperations });
      const outcome: DraftSaveOutcome = {
        kind: 'saved',
        savedAt: res.data.savedAt,
        rowVersion: res.data.rowVersion ?? res.etag ?? '',
      };
      dirtyOverridesRef.current = {};
      actionsRef.current = {};
      lastFieldErrorsRef.current = {}; // a successful save resolves earlier server field errors
      setPendingActions({});
      setDraftValues({});
      // The draft contract cannot carry Validate/Edit, so keep the outcome here until the server reports a status.
      setSavedActions((current) => ({ ...current, ...savedNow }));
      dispatch(
        reviewSessionActions.saveSucceeded({
          savedAt: res.data.savedAt,
          rowVersion: outcome.rowVersion,
        }),
      );
      // §20 invalidation: mutations invalidate the workspace + queue + stats.
      await queryClient.invalidateQueries({ queryKey: reviewQueryKeys.workspace(reviewId) });
      await queryClient.invalidateQueries({ queryKey: ['reviews'] });
      return outcome;
    } catch (error) {
      dispatch(reviewSessionActions.saveFailed());
      if (error instanceof ReviewApiError) {
        if (error.status === 422) {
          const fieldErrors: Record<string, string> = {};
          for (const e of error.problem?.errors ?? []) {
            fieldErrors[mapFieldErrorKey(e.field)] = e.message;
          }
          lastFieldErrorsRef.current = fieldErrors;
          return { kind: 'validation', fieldErrors: error.problem?.errors ?? [] };
        }
        if (error.status === 409) {
          // §22 state-conflict: keep dirty edits; show reload flow (page-level).
          return { kind: 'conflict', currentStatus: error.problem?.currentStatus };
        }
        if (error.status === 423) {
          // §12.6 lock lost/expired: keep unsaved edits; read-only.
          dispatch(reviewSessionActions.readOnly('expired'));
          return { kind: 'lock-lost' };
        }
        if (error.status === 403) {
          dispatch(reviewSessionActions.readOnly('assigned-else'));
          return { kind: 'forbidden' };
        }
        return { kind: 'error', message: error.message };
      }
      return { kind: 'error', message: error instanceof Error ? error.message : 'Unable to save draft.' };
    } finally {
      savingRef.current = false;
    }
  }, [reviewId, session.dirtyFields, session.rowVersion, dispatch, queryClient, saveMutation]);

  const setFieldValue = useCallback(
    (fieldId: string, fieldName: string, value: string | null) => {
      void fieldName;
      if (!canEdit) return; // §12.5: editing gated on lock ownership
      dirtyOverridesRef.current[fieldId] = value;
      actionsRef.current[fieldId] = 'Edit';
      delete lastFieldErrorsRef.current[fieldId]; // editing a field clears its previous server error
      setPendingActions((current) => ({ ...current, [fieldId]: 'Edit' }));
      setDraftValues((current) => ({ ...current, [fieldId]: value }));
      dispatch(reviewSessionActions.markFieldDirty(fieldId));
    },
    [canEdit, dispatch],
  );

  const validateField = useCallback(
    (fieldId: string, currentValue: string | null) => {
      if (!canEdit) return;
      // A field already edited stays Edit: its value differs from what was extracted.
      if (actionsRef.current[fieldId] === 'Edit') return;
      // A field with no value cannot be confirmed (the server refuses it); it needs a value typed in. Validate All skips it, so
      // one empty cell no longer fails the whole save.
      if (!(currentValue ?? '').trim()) return;
      dirtyOverridesRef.current[fieldId] = currentValue;
      actionsRef.current[fieldId] = 'Validate';
      setPendingActions((current) => ({ ...current, [fieldId]: 'Validate' }));
      dispatch(reviewSessionActions.markFieldDirty(fieldId));
    },
    [canEdit, dispatch],
  );

  const clearDirty = useCallback((fieldId: string) => {
    delete dirtyOverridesRef.current[fieldId];
    delete actionsRef.current[fieldId];
    setPendingActions((current) => {
      const { [fieldId]: _gone, ...rest } = current;
      return rest;
    });
    setDraftValues((current) => {
      const { [fieldId]: _removed, ...rest } = current;
      return rest;
    });
  }, []);

  // Only fields the editor really holds a value for count as unsaved. A stale id left in the session (after a remount
  // or a reload) has nothing to save, so it must not show up as "1 unsaved change" or keep the button enabled.
  const dirtyFieldIds = useMemo(
    () => session.dirtyFields.filter((fieldId) => fieldId in draftValues || fieldId in pendingActions),
    [session.dirtyFields, draftValues, pendingActions],
  );

  return {
    canEdit,
    dirtyFieldIds,
    draftValues,
    isDirty: dirtyFieldIds.length > 0 || session.notesDirty,
    saving,
    setFieldValue,
    validateField,
    pendingActions,
    resolvedActions: { ...savedActions, ...pendingActions },
    clearDirty,
    save,
    fieldErrors: lastFieldErrorsRef.current,
  };
}
