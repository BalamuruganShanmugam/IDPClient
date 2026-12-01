import { describe, expect, it } from 'vitest';
import { buildDocumentConfidenceIndex, repositoryConfidenceFor } from '../../queries/documentConfidenceIndex';
import { toQueueItemViewModel } from '../../mappers/reviewMappers';
import type { ReviewQueueItem } from '../../types/review';

// The two screenshots: the Documents grid shows 100% for these, the Review Queue showed "0% · Low".
const repository = [
  { documentId: 'D-ID', displayFileName: 'ID_Card.pdf', confidence: 1 },
  { documentId: 'D-RC', displayFileName: 'Restaurant_Receipt.pdf', confidence: 1 },
  { documentId: 'D-IN', displayFileName: 'Invoice.pdf', confidence: 0 },
  { documentId: 'D-A1', displayFileName: 'Statement.pdf', confidence: 0.8 },
  { documentId: 'D-A2', displayFileName: 'statement.PDF', confidence: 0.4 },
  { documentId: 'D-NS', displayFileName: 'NoScore.pdf', confidence: null },
];
const index = buildDocumentConfidenceIndex(repository);
const queueRow = (o: Partial<ReviewQueueItem>): ReviewQueueItem => ({
  reviewId: 'R1', documentName: 'ID_Card.pdf', reviewReason: 'LowConfidence', issueCount: 1, confidence: 0, reviewStatus: 'NeedsReview', updatedAt: '2026-11-13T23:39:19Z', ...o,
} as ReviewQueueItem);

describe('repositoryConfidenceFor', () => {
  it('finds the document by id when the queue row carries it', () => {
    expect(repositoryConfidenceFor(queueRow({ documentId: 'D-RC', documentName: 'whatever.pdf' }), index)).toBe(1);
  });
  it('finds the document by its unique name when the row has no id', () => {
    expect(repositoryConfidenceFor(queueRow({ documentName: 'ID_Card.pdf' }), index)).toBe(1);
    expect(repositoryConfidenceFor(queueRow({ documentName: 'id_card.PDF' }), index)).toBe(1);
  });
  it('never guesses between two documents that share a name', () => {
    expect(repositoryConfidenceFor(queueRow({ documentName: 'Statement.pdf' }), index)).toBeUndefined();
  });
  it('is undefined when the repository does not know the document, or has not loaded', () => {
    expect(repositoryConfidenceFor(queueRow({ documentName: 'Unknown.pdf' }), index)).toBeUndefined();
    expect(repositoryConfidenceFor(queueRow({}), undefined)).toBeUndefined();
  });
  it('keeps a real 0 and a missing value distinct', () => {
    expect(repositoryConfidenceFor(queueRow({ documentName: 'Invoice.pdf' }), index)).toBe(0);
    expect(repositoryConfidenceFor(queueRow({ documentName: 'NoScore.pdf' }), index)).toBeNull();
  });
});

describe('Review Queue shows what the Documents grid shows', () => {
  it('ID_Card.pdf and Restaurant_Receipt.pdf: 100%, not "0% Low" (the screenshots)', () => {
    for (const name of ['ID_Card.pdf', 'Restaurant_Receipt.pdf']) {
      const item = queueRow({ documentName: name });
      expect(toQueueItemViewModel(item, repositoryConfidenceFor(item, index)).confidencePct).toBe(100);
    }
  });
  it('falls back to the queue row only when the repository does not know the document', () => {
    const item = queueRow({ documentName: 'Unknown.pdf', confidence: 0.7 });
    expect(toQueueItemViewModel(item, repositoryConfidenceFor(item, index)).confidencePct).toBe(70);
  });
  it('a document with no confidence anywhere stays Not Available (null), never 0', () => {
    const item = queueRow({ documentName: 'NoScore.pdf', confidence: undefined as never });
    expect(toQueueItemViewModel(item, repositoryConfidenceFor(item, index)).confidencePct).toBeNull();
  });
});
