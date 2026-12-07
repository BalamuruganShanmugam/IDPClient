import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/services/document.service', () => ({ reprocessDocuments: vi.fn(), getReprocessCandidateCount: vi.fn() }));
vi.mock('@/features/schema-management/workspace/components/ReprocessingStatus', () => ({ notifyReprocessingChanged: vi.fn() }));

import { getReprocessCandidateCount, reprocessDocuments } from '@/services/document.service';
import { ReprocessMenu } from './ReprocessMenu';

describe('ReprocessMenu', () => {
  beforeEach(() => { vi.mocked(getReprocessCandidateCount).mockReset(); vi.mocked(reprocessDocuments).mockReset(); });

  it('offers the groups, counts the chosen one and reprocesses it', async () => {
    vi.mocked(getReprocessCandidateCount).mockResolvedValue(7);
    vi.mocked(reprocessDocuments).mockResolvedValue({ queued: ['a'], skipped: [] });
    const onDone = vi.fn();
    render(<ReprocessMenu onDone={onDone} />);

    fireEvent.click(screen.getByRole('button', { name: 'Reprocess ▾' }));
    expect(screen.getAllByRole('menuitem').map((m) => m.querySelector('b')?.textContent)).toEqual(['Unclassified Documents', 'Failed Documents', 'All Documents Not Approved']);
    fireEvent.click(screen.getByRole('menuitem', { name: /Unclassified Documents/ }));

    expect(await screen.findByRole('heading', { name: 'Reprocess Unclassified Documents' })).toBeInTheDocument();
    expect(getReprocessCandidateCount).toHaveBeenCalledWith('unclassified');
    expect(screen.getByText('7 documents')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Reprocess' }));
    await waitFor(() => expect(onDone).toHaveBeenCalledWith({ queued: ['a'], skipped: [] }));
    expect(reprocessDocuments).toHaveBeenCalledWith({ scope: 'unclassified' }, false);
  });

  it('says so instead of opening the dialog when a group is empty', async () => {
    vi.mocked(getReprocessCandidateCount).mockResolvedValue(0);
    render(<ReprocessMenu onDone={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Reprocess ▾' }));
    fireEvent.click(screen.getByRole('menuitem', { name: /Failed Documents/ }));

    expect(await screen.findByRole('status')).toHaveTextContent('There are no failed documents to reprocess.');
    expect(screen.queryByRole('alertdialog')).toBeNull();
  });
});
