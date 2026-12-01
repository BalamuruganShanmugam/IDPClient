import { describe, expect, it } from 'vitest';
import { disabledState, enabledState, keepDraftOnFailure } from '../packageManagement';

describe('package management helpers', () => {
  it('returns enabled and disabled states', () => {
    expect(enabledState({ name: 'draft' })).toEqual({ definition: { name: 'draft' }, packageState: 'Enabled', serverErrors: [], conflicts: [] });
    expect(disabledState({ name: 'draft' })).toEqual({ definition: { name: 'draft' }, packageState: 'Disabled', serverErrors: [], conflicts: [] });
  });

  it('preserves drafts on validation failure or conflict', () => {
    expect(keepDraftOnFailure({ name: 'draft' }, { definition: { name: 'saved' }, packageState: 'Enabled', serverErrors: [{ message: 'Invalid' }], conflicts: [] })).toEqual({ name: 'draft' });
    expect(keepDraftOnFailure({ name: 'draft' }, { definition: { name: 'saved' }, packageState: 'Enabled', serverErrors: [], conflicts: [{ message: 'Conflict' }] })).toEqual({ name: 'draft' });
    expect(keepDraftOnFailure({ name: 'draft' }, { definition: { name: 'saved' }, packageState: 'Enabled', serverErrors: [], conflicts: [] })).toEqual({ name: 'saved' });
  });
});
