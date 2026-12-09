import { useState } from 'react';
import { DropDownButtonComponent } from '@/modules/document-repository/components/syncfusion';
import { RepositoryApi, type DocumentExportFormat } from '@/services/document.service';

/** Formats of "Download data" (GET documents/{id}/export/{format}), as the document viewer's Export Data menu offers them. */
const DATA_FORMATS: Array<{ format: DocumentExportFormat; label: string }> = [
  { format: 'json', label: 'JSON' },
  { format: 'xml', label: 'XML' },
  { format: 'csv', label: 'CSV' },
  { format: 'xlsx', label: 'Excel' },
];

/**
 * Extracted data exists once classification and extraction have run. A document still being processed has none yet; any
 * other state may have it (a failed document may have failed after extraction), so the server's answer decides there.
 */
export function hasExtractedData(status: string | null | undefined): boolean {
  return status !== 'Processing';
}

type Props = {
  documentId: string;
  fileName: string;
  status: string | null | undefined;
  /** Shows a message in the page's notice line (errors and "nothing to export yet"). */
  onNotice: (text: string) => void;
};

type MenuItem = { id: string; text: string; disabled?: boolean; separator?: boolean };

/**
 * The row's "More" menu: download the original file, or the extracted data as JSON, XML, CSV or Excel. Both use the same
 * endpoints as the document viewer's Download and Export Data buttons, so every role that can open a document can use them.
 */
export function DocumentMoreMenu({ documentId, fileName, status, onNotice }: Props) {
  const [busy, setBusy] = useState(false);
  const dataReady = hasExtractedData(status);
  const baseName = fileName.replace(/\.[^.]+$/, '') || 'document';

  const items: MenuItem[] = [
    { id: 'original', text: 'Download original file' },
    { id: 'separator', text: '', separator: true },
    ...DATA_FORMATS.map(({ format, label }) => ({
      id: `data:${format}`,
      text: dataReady ? `Download data (${label})` : `Download data (${label}) - available after processing`,
      disabled: !dataReady,
    })),
  ];

  const run = async (id: string) => {
    setBusy(true);
    try {
      if (id === 'original') {
        await RepositoryApi.downloadDocument(documentId, fileName);
      } else if (id.startsWith('data:')) {
        await RepositoryApi.exportDocumentData(documentId, id.slice(5) as DocumentExportFormat, baseName);
      }
    } catch (error) {
      onNotice(error instanceof Error && error.message ? error.message : 'The download failed. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <DropDownButtonComponent
      cssClass="e-small e-outline document-row-action document-more-menu"
      items={items}
      disabled={busy}
      aria-label={`More actions for ${fileName}`}
      aria-busy={busy}
      select={(args: { item?: { id?: string; disabled?: boolean } }) => {
        const id = args.item?.id;
        if (!id || args.item?.disabled || id === 'separator') return;
        void run(id);
      }}
    >
      {busy ? 'Downloading…' : 'More'}
    </DropDownButtonComponent>
  );
}
