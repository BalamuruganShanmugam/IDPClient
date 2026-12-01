// Approve carries no field changes, so unsaved edits are saved as a draft first and the approval uses the
// rowVersion that save returned. A failed save stops the approval and leaves the edits in place.

import type { DraftSaveOutcome } from './useReviewDraftEditor';
import type { OutcomeAction } from './useReviewOutcome';

export type ApproveAfterSaveResult =
  | { kind: 'outcome'; outcome: OutcomeAction | null }
  | { kind: 'save-failed'; save: DraftSaveOutcome | null };

export async function approveAfterSave(args: {
  dirtyCount: number;
  rowVersion: string;
  save: () => Promise<DraftSaveOutcome | null>;
  approve: (rowVersion: string) => Promise<OutcomeAction | null>;
}): Promise<ApproveAfterSaveResult> {
  let rowVersion = args.rowVersion;
  if (args.dirtyCount > 0) {
    const saved = await args.save();
    if (saved?.kind !== 'saved') return { kind: 'save-failed', save: saved };
    rowVersion = saved.rowVersion || rowVersion;
  }
  return { kind: 'outcome', outcome: await args.approve(rowVersion) };
}
