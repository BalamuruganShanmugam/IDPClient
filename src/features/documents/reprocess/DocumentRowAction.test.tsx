import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/features/review-workspace/fieldReview/exportsApi', () => ({ retryFailedExportsForDocument: vi.fn() }));

import { retryFailedExportsForDocument } from '@/features/review-workspace/fieldReview/exportsApi';
import { DocumentRowAction, describeExportRetry, rowActionFor } from './DocumentRowAction';

describe('DocumentRowAction', () => {
  beforeEach(() => { vi.mocked(retryFailedExportsForDocument).mockReset(); });

  it('offers one action per document state', () => {
    expect(rowActionFor('ReviewRequired', 'NotExported')).toBe('reprocess');
    expect(rowActionFor('InReview', null)).toBe('reprocess');
    expect(rowActionFor('Failed', null)).toBe('reprocess');
    expect(rowActionFor('Completed', 'ExportFailed')).toBe('retryExport');
    for (const status of ['Completed', 'Approved', 'Exported', 'Rejected', 'Processing', 'Queued']) expect(rowActionFor(status, 'Exported')).toBeNull();
    expect(rowActionFor('ReviewRequired', null, true)).toBeNull();
  });

  it('opens the reprocess dialog for a document in review', () => {
    const onReprocess = vi.fn();
    render(<DocumentRowAction documentId="d1" status="ReviewRequired" onReprocess={onReprocess} onNotice={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Reprocess' }));
    expect(onReprocess).toHaveBeenCalledWith('d1');
  });

  it('retries a failed export and reports it', async () => {
    vi.mocked(retryFailedExportsForDocument).mockResolvedValue({ retried: 2, stillRetrying: 0 });
    const onNotice = vi.fn();
    render(<DocumentRowAction documentId="d1" status="Completed" exportStatus="ExportFailed" onReprocess={vi.fn()} onNotice={onNotice} />);
    fireEvent.click(screen.getByRole('button', { name: 'Retry Export' }));
    await waitFor(() => expect(onNotice).toHaveBeenCalledWith('Export retried for 2 destinations.', true));
    expect(retryFailedExportsForDocument).toHaveBeenCalledWith('d1');
  });

  it('shows nothing for an approved, exported or rejected document', () => {
    const { container } = render(<DocumentRowAction documentId="d1" status="Rejected" exportStatus="NotExported" onReprocess={vi.fn()} onNotice={vi.fn()} />);
    expect(container).toBeEmptyDOMElement();
  });

  it('describes retries', () => {
    expect(describeExportRetry(1, 0)).toBe('Export retried for 1 destination.');
    expect(describeExportRetry(0, 1)).toBe('The export is already being retried automatically.');
    expect(describeExportRetry(0, 0)).toBe('No failed export to retry.');
  });
});
