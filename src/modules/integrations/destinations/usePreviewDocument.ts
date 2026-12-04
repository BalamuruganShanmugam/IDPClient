import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { fetchPreviewDocument, fetchPreviewDocuments } from './destinationsApi';
import { SAMPLE_FIELDS } from './destinationConfig';

const norm = (v: string) => v.replace(/[^A-Za-z0-9]/g, '').toLowerCase();

/**
 * Preselects the newest approved document; falls back to fixed sample data when there is none.
 * With a schema, only documents of that schema are offered (documents from older servers carry no schema and are always offered).
 * `payload` is the schema-shaped payload the export sends, when the server can build it.
 */
export function usePreviewDocument(schema?: string) {
  const [chosen, setChosen] = useState<string | null>(null);
  const list = useQuery({ queryKey: ['destination-preview-documents'], queryFn: fetchPreviewDocuments });
  const documents = (list.data ?? []).filter((d) => !schema || !d.schemaName || norm(d.schemaName) === norm(schema));
  const documentId = (chosen && documents.some((d) => d.documentId === chosen) ? chosen : null) ?? documents[0]?.documentId ?? null;
  const detail = useQuery({
    queryKey: ['destination-preview-document', documentId],
    queryFn: () => fetchPreviewDocument(documentId as string),
    enabled: documentId !== null,
  });
  const fields = documentId !== null && detail.data ? detail.data.fields : SAMPLE_FIELDS;
  const payload = documentId !== null && detail.data?.payload ? detail.data.payload : null;
  return { documents, documentId, setDocumentId: setChosen, fields, payload, isSample: documentId === null || !detail.data };
}
