import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { fetchPreviewDocument, fetchPreviewDocuments } from './destinationsApi';
import { SAMPLE_FIELDS } from './destinationConfig';

/** Preselects the newest approved document; falls back to fixed sample data when there is none. */
export function usePreviewDocument() {
  const [chosen, setChosen] = useState<string | null>(null);
  const list = useQuery({ queryKey: ['destination-preview-documents'], queryFn: fetchPreviewDocuments });
  const documents = list.data ?? [];
  const documentId = chosen ?? documents[0]?.documentId ?? null;
  const detail = useQuery({
    queryKey: ['destination-preview-document', documentId],
    queryFn: () => fetchPreviewDocument(documentId as string),
    enabled: documentId !== null,
  });
  const fields = documentId !== null && detail.data ? detail.data.fields : SAMPLE_FIELDS;
  return { documents, documentId, setDocumentId: setChosen, fields, isSample: documentId === null || !detail.data };
}
