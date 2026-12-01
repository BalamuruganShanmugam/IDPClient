import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('./reviewApi', () => ({ getReviewQueue: vi.fn(), getReviewWorkspace: vi.fn() }));

import { getReviewQueue, getReviewWorkspace } from './reviewApi';
import { resolveReviewIdForDocument } from './resolveReviewForDocument';

const queue = (items: Array<Record<string, unknown>>) => ({ data: { items, totalCount: items.length } }) as never;
const workspaceFor = (documentId: string) => ({ data: { review: { documentId } } }) as never;

beforeEach(() => { vi.mocked(getReviewQueue).mockReset(); vi.mocked(getReviewWorkspace).mockReset(); });

describe('resolveReviewIdForDocument', () => {
  it('returns the review whose workspace belongs to the document', async () => {
    vi.mocked(getReviewQueue).mockResolvedValue(queue([{ reviewId: 'R1', documentName: 'a.pdf' }, { reviewId: 'R2', documentName: 'a.pdf' }]));
    vi.mocked(getReviewWorkspace).mockImplementation(async (id) => workspaceFor(id === 'R2' ? 'DOC2' : 'DOC1'));
    expect(await resolveReviewIdForDocument('DOC2', 'a.pdf')).toBe('R2');
  });

  it('uses documentId on the queue item when the API provides it, without extra calls', async () => {
    vi.mocked(getReviewQueue).mockResolvedValue(queue([{ reviewId: 'R9', documentId: 'DOC9', documentName: 'z.pdf' }]));
    expect(await resolveReviewIdForDocument('DOC9', 'z.pdf')).toBe('R9');
    expect(getReviewWorkspace).not.toHaveBeenCalled();
  });

  it('returns null when no review matches, and skips unreadable candidates', async () => {
    vi.mocked(getReviewQueue).mockResolvedValue(queue([{ reviewId: 'R1', documentName: 'a.pdf' }, { reviewId: 'R2', documentName: 'other.pdf' }]));
    vi.mocked(getReviewWorkspace).mockRejectedValue(new Error('403'));
    expect(await resolveReviewIdForDocument('DOCX', 'a.pdf')).toBeNull();
    expect(getReviewWorkspace).toHaveBeenCalledTimes(1); // R2 skipped by name
  });
});
