import { useEffect, useState } from 'react';
import { ModalShell } from '@/features/schema-management/catalog/components/ModalShell';
import { reprocessDocuments, type ReprocessResult } from '@/services/document.service';

/** Document states a manual reprocess applies to. Approved, archived and processing documents are not reprocessed. */
const REPROCESSABLE = new Set(['reviewrequired', 'needsreview', 'inreview', 'ready', 'failed', 'rejected']);

export function canReprocess(status: string | null | undefined): boolean {
  return REPROCESSABLE.has((status ?? '').replace(/[^a-z]/gi, '').toLowerCase());
}

/** One line for a toast or notice: how many were queued and how many were skipped and why. */
export function describeReprocessResult(result: ReprocessResult): string {
  const queued = result.queued.length;
  const parts = [queued === 0 ? 'No document was reprocessed.' : `${queued} document${queued === 1 ? ' is' : 's are'} being reprocessed.`];
  if (result.skipped.length > 0) {
    const reasons = [...new Set(result.skipped.map((s) => s.reason))];
    parts.push(`${result.skipped.length} skipped: ${reasons.join(' ')}`);
  }
  return parts.join(' ');
}

type Props = {
  documentIds: string[];
  /** Selected documents that will be skipped (approved, archived, processing); shown so the user is not surprised. */
  skippedCount?: number;
  onClose: () => void;
  onDone: (result: ReprocessResult) => void;
};

/**
 * Confirms a manual reprocess. By default each document is classified again against the current schemas from its saved extraction,
 * which is quick; "Run OCR and extraction again" is for documents whose text was read wrongly. An open review is replaced.
 */
export function ReprocessDialog({ documentIds, skippedCount = 0, onClose, onDone }: Props) {
  const [reextract, setReextract] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => { setReextract(false); setError(null); }, [documentIds.join(',')]);

  const count = documentIds.length;
  const single = count === 1;

  async function submit() {
    if (busy || count === 0) return;
    setBusy(true);
    setError(null);
    try {
      onDone(await reprocessDocuments(documentIds, reextract));
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : 'Unable to start reprocessing. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <ModalShell label="Reprocess Documents Dialog" width="500px" role="alertdialog" onClose={() => { if (!busy) onClose(); }}>
      <h2>{single ? 'Reprocess Document' : `Reprocess ${count} Documents`}</h2>
      <p>
        {single ? 'The document is' : 'The documents are'} classified again against the current schemas, matched to {single ? 'its' : 'their'} schema
        and sent to review. Use this after adding or deleting a schema.
      </p>
      <ul className="note" style={{ paddingLeft: 18 }}>
        <li>An open review is replaced by a new one. Changes a reviewer saved in it are not carried over.</li>
        {skippedCount > 0 ? <li>{skippedCount} selected document{skippedCount === 1 ? ' is' : 's are'} approved or still processing and will be skipped.</li> : null}
      </ul>
      <label style={{ display: 'flex', gap: 8, alignItems: 'flex-start', marginTop: 12 }}>
        <input type="checkbox" checked={reextract} onChange={(e) => setReextract(e.target.checked)} disabled={busy} />
        <span>
          Run OCR and extraction again
          <span className="note" style={{ display: 'block' }}>Slower. Only needed when the text was read wrongly; otherwise the saved extraction is reused.</span>
        </span>
      </label>
      {error ? <p role="alert" style={{ color: '#b42318' }}>{error}</p> : null}
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12, marginTop: 16 }}>
        <button type="button" disabled={busy} onClick={onClose}>Cancel</button>
        <button type="button" className="e-btn e-primary" disabled={busy || count === 0} aria-busy={busy} onClick={() => { void submit(); }}>{busy ? 'Starting…' : 'Reprocess'}</button>
      </div>
    </ModalShell>
  );
}
