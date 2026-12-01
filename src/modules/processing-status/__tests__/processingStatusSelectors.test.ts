import { describe, expect, it } from 'vitest';
import type { RootState } from '@/store';
import { mockProcessingStatusRecords } from '@/services/mockData';
import { selectProcessingStatusPageModel } from '../processingStatusSelectors';

describe('selectProcessingStatusPageModel', () => {
  it('derives route actions and status metadata from the record', () => {
    const state = {
      processingStatus: {
        selectedDocumentId: 'INV001',
        record: mockProcessingStatusRecords.INV001,
        loading: false,
        refreshing: false,
        error: null,
        lastLoadedAt: null,
      },
    } as RootState;

    const page = selectProcessingStatusPageModel(state);

    expect(page?.documentId).toBe('INV001');
    expect(page?.statusTone).toBe('success');
    expect(page?.progress).toBe(100);
    expect(page?.metrics).toHaveLength(4);
    expect(page?.actions.some((action) => action.label === 'Open classification' && action.to === '/documents/INV001/classification')).toBe(true);
    expect(page?.actions.some((action) => action.label === 'Open review' && !action.disabled)).toBe(true);
  });
});
