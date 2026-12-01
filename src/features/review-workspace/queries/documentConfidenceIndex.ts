// The Documents grid and the Review Queue must print one confidence per document. The repository list is the one place
// that carries the document's confidence, so the queue looks each row up there instead of trusting its own
// `confidence`, which is 0 when the review service has not filled it.

import { useQuery } from '@tanstack/react-query';
import { fetchDocumentRepositoryInbox } from '@/modules/document-repository/documentRepository.inbox.service';
import type { ReviewQueueItem } from '../types/review';

export type DocumentConfidenceIndex = {
  byId: Map<string, number | null>;
  /** Only names that identify exactly one document; an ambiguous name is never guessed. */
  byUniqueName: Map<string, number | null>;
};

type IndexedDocument = { documentId: string; displayFileName: string; confidence: number | null };

export function buildDocumentConfidenceIndex(documents: ReadonlyArray<IndexedDocument>): DocumentConfidenceIndex {
  const byId = new Map<string, number | null>();
  const nameCount = new Map<string, number>();
  documents.forEach((d) => {
    byId.set(d.documentId, d.confidence);
    const key = d.displayFileName.trim().toLowerCase();
    nameCount.set(key, (nameCount.get(key) ?? 0) + 1);
  });
  const byUniqueName = new Map<string, number | null>();
  documents.forEach((d) => {
    const key = d.displayFileName.trim().toLowerCase();
    if (nameCount.get(key) === 1) byUniqueName.set(key, d.confidence);
  });
  return { byId, byUniqueName };
}

/** The repository's confidence for a queue row, or undefined when the repository does not know the document. */
export function repositoryConfidenceFor(item: Pick<ReviewQueueItem, 'documentId' | 'documentName'>, index: DocumentConfidenceIndex | undefined): number | null | undefined {
  if (!index) return undefined;
  if (item.documentId && index.byId.has(item.documentId)) return index.byId.get(item.documentId);
  const key = item.documentName?.trim().toLowerCase();
  return key && index.byUniqueName.has(key) ? index.byUniqueName.get(key) : undefined;
}

/** Same data as the Documents grid. The 'documents' key prefix means approve / reject / upload refresh it too. */
export function useDocumentConfidenceIndex() {
  return useQuery({
    queryKey: ['documents', 'confidence-index'],
    queryFn: async () => {
      const page = await fetchDocumentRepositoryInbox({ page: 1, pageSize: 500, searchText: '', status: 'All', sortBy: 'receivedAtDesc' } as never);
      return buildDocumentConfidenceIndex(page.items);
    },
    staleTime: 30_000,
    retry: false,
  });
}
