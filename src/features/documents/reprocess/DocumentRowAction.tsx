import { useState } from 'react';
import { retryFailedExportsForDocument } from '@/features/review-workspace/fieldReview/exportsApi';
import { canReprocess } from './ReprocessDialog';

export type RowAction = 'reprocess' | 'retryExport' | null;

/**
 * The one action a document row offers: Retry Export when its export failed, Reprocess when it is in review or its processing
 * failed, and nothing for documents being processed or finished (approved, completed, exported, rejected).
 */
export function rowActionFor(status: string | null | undefined, exportStatus: string | null | undefined, reprocessing = false): RowAction {
  if (reprocessing) return null;
  if (exportStatus === 'ExportFailed') return 'retryExport';
  return canReprocess(status) ? 'reprocess' : null;
}

/** "N destination(s) retried" or why nothing was retried, for a notice. */
export function describeExportRetry(retried: number, stillRetrying: number): string {
  if (retried > 0) return `Export retried for ${retried} destination${retried === 1 ? '' : 's'}.`;
  if (stillRetrying > 0) return 'The export is already being retried automatically.';
  return 'No failed export to retry.';
}

type Props = {
  documentId: string;
  status: string | null | undefined;
  exportStatus?: string | null;
  reprocessing?: boolean;
  onReprocess: (documentId: string) => void;
  onNotice: (text: string, retried: boolean) => void;
};

export function DocumentRowAction({ documentId, status, exportStatus, reprocessing, onReprocess, onNotice }: Props) {
  const [busy, setBusy] = useState(false);
  const action = rowActionFor(status, exportStatus, reprocessing);
  if (!action) return null;

  if (action === 'reprocess') {
    return (
      <button type="button" className="e-btn e-small e-outline document-row-action" onClick={() => onReprocess(documentId)}>
        Reprocess
      </button>
    );
  }

  const retry = async () => {
    setBusy(true);
    try {
      const { retried, stillRetrying } = await retryFailedExportsForDocument(documentId);
      onNotice(describeExportRetry(retried, stillRetrying), retried > 0);
    } catch (error) {
      onNotice(error instanceof Error && error.message ? error.message : 'Unable to retry the export. Please try again.', false);
    } finally {
      setBusy(false);
    }
  };

  return (
    <button type="button" className="e-btn e-small e-outline document-row-action" disabled={busy} aria-busy={busy} onClick={() => { void retry(); }}>
      {busy ? 'Retrying…' : 'Retry Export'}
    </button>
  );
}
