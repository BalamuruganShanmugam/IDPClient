// Regression: typed text must be visible. Draft values used to live only in a ref, so a controlled input
// never re-rendered and every keystroke snapped back to the server value.
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { configureStore } from '@reduxjs/toolkit';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Provider } from 'react-redux';
import authSlice, { setAuthenticatedUser } from '@/store/authSlice';
import { reviewSessionReducer, reviewSessionActions } from '../../store/reviewSessionSlice';
import reviewWorkspaceSelectionReducer from '../../store/reviewWorkspaceSelectionSlice';
import { useReviewDraftEditor } from '../../hooks/useReviewDraftEditor';
import { ExtractionReviewPanel, type ReviewFieldCard } from '../../components/ExtractionReviewPanel';

afterEach(cleanup);

const serverField = (overrides: Partial<ReviewFieldCard> = {}): ReviewFieldCard => ({
  fieldId: 'f1', fieldName: 'Total', fieldValue: '100', confidencePct: 90, pageNumber: 1,
  validationStatusLabel: 'Needs Review', isDirty: false, originalValue: '100', hasLocation: false, locationMetadata: null,
  ...overrides,
} as ReviewFieldCard);

function Harness() {
  const draft = useReviewDraftEditor('R1');
  const fields = [serverField()].map((f) => (f.fieldId in draft.draftValues ? { ...f, fieldValue: draft.draftValues[f.fieldId], isDirty: true } : f));
  return (
    <ExtractionReviewPanel
      fields={fields}
      selectedFieldId="f1"
      editable={draft.canEdit}
      saving={draft.saving}
      fieldErrors={draft.fieldErrors}
      onSelect={() => {}}
      onChange={(field, value) => draft.setFieldValue(field.fieldId, field.fieldName, value)}
    />
  );
}

function renderHarness(owned = true) {
  const store = configureStore({ reducer: { auth: authSlice, reviewSession: reviewSessionReducer, reviewWorkspaceSelection: reviewWorkspaceSelectionReducer } });
  store.dispatch(setAuthenticatedUser({ userId: 'u', userName: 'n', email: 'e', role: 'Reviewer', tenantId: 't', tenantName: 'T', permissions: ['Review.Read', 'Review.Work'] }));
  store.dispatch(reviewSessionActions.sessionStarted({ reviewId: 'R1', rowVersion: 'v1' }));
  if (owned) {
    store.dispatch(reviewSessionActions.lockAcquired({ lockedBy: 'u', lockedByName: 'n', acquiredAt: new Date().toISOString(), expiresAt: new Date(Date.now() + 300_000).toISOString(), isOwnedByCaller: true }));
  }
  render(<Provider store={store}><QueryClientProvider client={new QueryClient()}><Harness /></QueryClientProvider></Provider>);
  return store;
}

describe('typing in a review field', () => {
  it('shows every typed character and marks the field modified', async () => {
    const store = renderHarness();
    const input = screen.getByLabelText('Total value') as HTMLInputElement;
    await userEvent.clear(input);
    await userEvent.type(input, '1350.50');
    expect(input.value).toBe('1350.50');
    expect(store.getState().reviewSession.dirtyFields).toEqual(['f1']);
    expect(store.getState().reviewSession.status).toBe('editing');
  });

  it('keeps accepting edits after the session moves to editing', async () => {
    renderHarness();
    const input = screen.getByLabelText('Total value') as HTMLInputElement;
    await userEvent.type(input, '1');
    await userEvent.type(input, '2');
    expect(input.value).toBe('100' + '12');
  });

  it('stays read-only without lock ownership', async () => {
    renderHarness(false);
    const input = screen.getByLabelText('Total value') as HTMLInputElement;
    expect(input.readOnly).toBe(true);
    await userEvent.type(input, '9');
    expect(input.value).toBe('100');
  });
});
