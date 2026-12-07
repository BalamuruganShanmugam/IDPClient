import { useEffect, useState } from 'react';
import { ModalShell } from '@/features/schema-management/catalog/components/ModalShell';
import { notifyReprocessingChanged } from '@/features/schema-management/workspace/components/ReprocessingStatus';
import { reprocessDocuments, type ReprocessResult, type ReprocessScope } from '@/services/document.service';

/** Document states a manual reprocess applies to. Approved, archived and processing documents are not reprocessed. */
const REPROCESSABLE = new Set(['reviewrequired', 'needsreview', 'inreview', 'ready', 'failed', 'rejected']);

export function canReprocess(status: string | null | undefined): boolean {
  return REPROCESSABLE.has((status ?? '').replace(/[^a-z]/gi, '').toLowerCase());
}

/** One line for a notice: how many were queued and how many were skipped and why. */
export function describeReprocessResult(result: ReprocessResult): string {
  const queued = result.queued.length;
  const parts = [queued === 0 ? 'No document was reprocessed.' : `${queued} document${queued === 1 ? ' is' : 's are'} being reprocessed.`];
  if (result.skipped.length > 0) {
    const reasons = [...new Set(result.skipped.map((s) => s.reason))];
    parts.push(`${result.skipped.length} skipped: ${reasons.join(' ')}`);
  }
  return parts.join(' ');
}

/** A group from the Documents list's Reprocess menu, with how many documents it has now. */
export type ReprocessGroup = { scope: ReprocessScope; label: string; count: number };

type Props = {
  /** One or more specific documents (the document page). */
  documentIds?: string[];
  /** Or a whole group (the Documents list). */
  group?: ReprocessGroup;
  onClose: () => void;
  onDone: (result: ReprocessResult) => void;
};

/**
 * Confirms a manual reprocess: each document is classified again against the current schemas from its saved extraction, matched and
 * sent to a fresh review. OCR and extraction are not run again: for the same file they give the same text, and classification reads
 * that text, so a new run cannot change the result (the server still runs them when no saved extraction can be reused).
 * An open review is replaced.
 */
export function ReprocessDialog({ documentIds = [], group, onClose, onDone }: Props) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const key = group ? group.scope : documentIds.join(',');
  useEffect(() => { setError(null); }, [key]);

  const count = group ? group.count : documentIds.length;
  const single = count === 1;
  const title = group ? `Reprocess ${group.label}` : single ? 'Reprocess Document' : `Reprocess ${count} Documents`;

  async function submit() {
    if (busy || count === 0) return;
    setBusy(true);
    setError(null);
    try {
      const result = await reprocessDocuments(group ? { scope: group.scope } : { documentIds }, false);
      notifyReprocessingChanged();
      onDone(result);
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : 'Unable to start reprocessing. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <ModalShell label="Reprocess Documents Dialog" width="500px" role="alertdialog" onClose={() => { if (!busy) onClose(); }}>
      <h2>{title}</h2>
      {group ? <p><b>{count} document{single ? '' : 's'}</b> across all pages.</p> : null}
      <p>
        {single ? 'The document is' : 'The documents are'} classified again against the current schemas, matched to {single ? 'its' : 'their'} schema
        and sent to review. Use this after adding or deleting a schema. Approved documents are never reprocessed.
      </p>
      <ul className="note" style={{ paddingLeft: 18 }}>
        <li>An open review is replaced by a new one. Changes a reviewer saved in it are not carried over.</li>
        <li>The saved extraction is reused, so this is quick; OCR and extraction run again only when there is none.</li>
      </ul>
      {error ? <p role="alert" style={{ color: '#b42318' }}>{error}</p> : null}
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12, marginTop: 16 }}>
        <button type="button" disabled={busy} onClick={onClose}>Cancel</button>
        <button type="button" className="e-btn e-primary" disabled={busy || count === 0} aria-busy={busy} onClick={() => { void submit(); }}>{busy ? 'Starting…' : 'Reprocess'}</button>
      </div>
    </ModalShell>
  );
}
