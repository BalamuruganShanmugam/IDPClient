// Save-then-approve: unsaved edits are saved first and the approval uses the rowVersion the save returned.
import { describe, expect, it, vi } from 'vitest';
import { approveAfterSave } from '../../hooks/approveAfterSave';
import type { DraftSaveOutcome } from '../../hooks/useReviewDraftEditor';
import type { OutcomeAction } from '../../hooks/useReviewOutcome';

const saved: DraftSaveOutcome = { kind: 'saved', savedAt: '2026-01-01T00:00:00Z', rowVersion: 'NEW' };
const approved: OutcomeAction = { kind: 'approved' };

describe('approveAfterSave', () => {
  it('saves dirty edits first, then approves with the rowVersion returned by the save', async () => {
    const order: string[] = [];
    const save = vi.fn(async () => { order.push('save'); return saved; });
    const approve = vi.fn(async (rv: string) => { order.push(`approve:${rv}`); return approved; });
    const result = await approveAfterSave({ dirtyCount: 2, rowVersion: 'OLD', save, approve });
    expect(order).toEqual(['save', 'approve:NEW']);
    expect(result).toEqual({ kind: 'outcome', outcome: approved });
  });

  it('does not save when nothing is dirty and approves with the current rowVersion', async () => {
    const save = vi.fn();
    const approve = vi.fn(async () => approved);
    await approveAfterSave({ dirtyCount: 0, rowVersion: 'OLD', save, approve });
    expect(save).not.toHaveBeenCalled();
    expect(approve).toHaveBeenCalledWith('OLD');
  });

  it('falls back to the current rowVersion when the save returns an empty one', async () => {
    const approve = vi.fn(async () => approved);
    await approveAfterSave({ dirtyCount: 1, rowVersion: 'OLD', save: async () => ({ ...saved, rowVersion: '' }), approve });
    expect(approve).toHaveBeenCalledWith('OLD');
  });

  it.each<[string, DraftSaveOutcome | null]>([
    ['validation', { kind: 'validation', fieldErrors: [{ field: 'fields[TotalAmount]', message: 'Invalid', code: 'x' }] }],
    ['conflict', { kind: 'conflict' }],
    ['lock-lost', { kind: 'lock-lost' }],
    ['forbidden', { kind: 'forbidden' }],
    ['error', { kind: 'error', message: 'boom' }],
    ['skipped (save already in flight)', null],
  ])('does not approve when the save ends as %s', async (_name, outcome) => {
    const approve = vi.fn();
    const result = await approveAfterSave({ dirtyCount: 1, rowVersion: 'OLD', save: async () => outcome, approve });
    expect(approve).not.toHaveBeenCalled();
    expect(result).toEqual({ kind: 'save-failed', save: outcome });
  });
});
