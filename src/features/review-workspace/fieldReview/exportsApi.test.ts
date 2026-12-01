import { describe, expect, it } from 'vitest';
import { latestExportStatusByDocument } from './exportsApi';
import { QUEUE_COLUMN_WIDTHS } from '../pages/ReviewQueuePage';
import { REPOSITORY_COLUMNS, REPOSITORY_COLUMNS_WITH_EXPORT } from '../../document-inbox/pages/repositoryColumns';

const item = (documentId: string, status: string) => ({ id: `e-${documentId}-${status}`, documentId, status, attempts: 1, createdOn: '', updatedOn: '' });

describe('export list join', () => {
  it('keeps the first (newest) export per document', () => {
    const map = latestExportStatusByDocument([item('d1', 'Exported'), item('d1', 'Failed'), item('d2', 'Pending')]);
    expect(map.get('d1')).toBe('Exported');
    expect(map.get('d2')).toBe('Pending');
    expect(map.get('d3')).toBeUndefined();
  });
});

describe('column plans total 100% so columns split the grid evenly', () => {
  it('review queue plans', () => {
    expect(QUEUE_COLUMN_WIDTHS.base.reduce((a, b) => a + b, 0)).toBe(100);
    expect(QUEUE_COLUMN_WIDTHS.withExport.reduce((a, b) => a + b, 0)).toBe(100);
  });
  it('documents plans', () => {
    expect(REPOSITORY_COLUMNS.reduce((a, c) => a + c.width, 0)).toBe(100);
    expect(REPOSITORY_COLUMNS_WITH_EXPORT.reduce((a, c) => a + c.width, 0)).toBe(100);
  });
});
