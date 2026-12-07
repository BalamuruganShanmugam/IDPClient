import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/services/document.service', () => ({ reprocessDocuments: vi.fn() }));
vi.mock('@/features/schema-management/workspace/components/ReprocessingStatus', () => ({ notifyReprocessingChanged: vi.fn() }));

import { reprocessDocuments } from '@/services/document.service';
import { notifyReprocessingChanged } from '@/features/schema-management/workspace/components/ReprocessingStatus';
import { ReprocessDialog, canReprocess, describeReprocessResult } from './ReprocessDialog';

const mocked = vi.mocked(reprocessDocuments);

describe('ReprocessDialog', () => {
  beforeEach(() => { mocked.mockReset(); });

  it('reprocesses from the saved extraction by default', async () => {
    mocked.mockResolvedValue({ queued: ['d1'], skipped: [] });
    const onDone = vi.fn();
    render(<ReprocessDialog documentIds={['d1']} onClose={vi.fn()} onDone={onDone} />);

    expect(screen.getByRole('heading', { name: 'Reprocess Document' })).toBeInTheDocument();
    expect(screen.getByText('The document is classified again against the current schemas, matched to its schema and sent to review.')).toBeInTheDocument();
    // Only that sentence: no further notes.
    expect(screen.queryByRole('list')).toBeNull();
    // No OCR/extraction choice: it cannot change classification.
    expect(screen.queryByRole('checkbox')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Reprocess' }));

    await waitFor(() => expect(onDone).toHaveBeenCalledWith({ queued: ['d1'], skipped: [] }));
    expect(mocked).toHaveBeenCalledWith({ documentIds: ['d1'] }, false);
    // Lists showing "Reprocessing" ask again at once.
    expect(notifyReprocessingChanged).toHaveBeenCalled();
  });

  it('keeps the dialog open with the error when the request fails', async () => {
    mocked.mockRejectedValue(new Error('Approved documents are not reprocessed.'));
    const onDone = vi.fn();
    render(<ReprocessDialog documentIds={['d1']} onClose={vi.fn()} onDone={onDone} />);
    fireEvent.click(screen.getByRole('button', { name: 'Reprocess' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Approved documents are not reprocessed.');
    expect(onDone).not.toHaveBeenCalled();
  });

  it('offers reprocess only for documents in review or whose processing failed', () => {
    ['ReviewRequired', 'Review Required', 'InReview', 'Failed'].forEach((s) => expect(canReprocess(s)).toBe(true));
    ['Completed', 'Approved', 'Exported', 'Rejected', 'Archived', 'Processing', 'Queued', undefined].forEach((s) => expect(canReprocess(s)).toBe(false));
  });

  it('summarises queued and skipped documents', () => {
    expect(describeReprocessResult({ queued: ['a', 'b'], skipped: [] })).toBe('2 documents are being reprocessed.');
    expect(describeReprocessResult({ queued: ['a'], skipped: [{ documentId: 'x', reason: 'Approved documents are not reprocessed.' }] }))
      .toBe('1 document is being reprocessed. 1 skipped: Approved documents are not reprocessed.');
  });
});
