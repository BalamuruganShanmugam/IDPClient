import { useEffect, useRef, useState } from 'react';
import { getReprocessing, type ReprocessingDocument } from '../../api/schemaArtifactApi';

const POLL_MS = 4000;

/**
 * Polls the documents a schema change sent back for processing until none is left. `startedWith` is how many the save reported,
 * so the panel can say how many are done.
 */
export function useReprocessing(schemaName: string | null, startedWith = 0) {
  const [items, setItems] = useState<ReprocessingDocument[]>([]);
  const [active, setActive] = useState(false);
  const total = useRef(startedWith);

  useEffect(() => {
    total.current = startedWith;
    if (!schemaName) { setItems([]); setActive(false); return undefined; }
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    setActive(true);
    const tick = async () => {
      try {
        const next = await getReprocessing(schemaName);
        if (stopped) return;
        setItems(next);
        total.current = Math.max(total.current, next.length);
        if (next.length === 0) { setActive(false); return; }
      } catch {
        if (stopped) return;
      }
      timer = setTimeout(() => { void tick(); }, POLL_MS);
    };
    void tick();
    return () => { stopped = true; if (timer) clearTimeout(timer); };
  }, [schemaName, startedWith]);

  return { items, active, total: total.current };
}

/** The schema editor's banner while documents are processed again after a schema change. */
export function ReprocessingStatus({ schemaName, startedWith }: { schemaName: string | null; startedWith: number }) {
  const { items, active, total } = useReprocessing(schemaName, startedWith);
  if (!schemaName || total === 0) return null;
  const done = Math.max(0, total - items.length);
  if (!active && items.length === 0) {
    return <div role="status" className="schema-editor__banner schema-editor__banner--success">All {total} document{total === 1 ? '' : 's'} were processed again with the new schema and are back in review.</div>;
  }
  return (
    <div role="status" aria-live="polite" className="schema-editor__banner" style={{ display: 'grid', gap: 4 }}>
      <b>Reprocessing {total} document{total === 1 ? '' : 's'} after the schema change… {done} done.</b>
      <ul style={{ margin: 0, paddingLeft: 18, maxHeight: 120, overflow: 'auto' }}>
        {items.map((d) => (
          <li key={d.documentId}>{d.fileName} <span className="muted">— {d.status === 'Processing' ? `${d.stage} ${d.progress}%` : 'Queued'}</span></li>
        ))}
      </ul>
    </div>
  );
}

// Lists ask again at once when a reprocess starts (the hook stops polling while nothing is reprocessing).
const listeners = new Set<() => void>();

/** Tells every reprocessing list to refresh now, for example right after the user started a reprocess. */
export function notifyReprocessingChanged() {
  listeners.forEach((listener) => listener());
}

/** Label for a document being processed again, from the reason the server gives. */
export function reprocessingTitle(reason?: string | null): string {
  const text = (reason ?? '').toLowerCase();
  if (text.includes('re-extracted')) return 'Processed again with OCR and extraction (requested manually)';
  if (text.includes('manually')) return 'Classified again against the current schemas (requested manually)';
  return 'Processed again after a schema change';
}

/**
 * Every document currently being processed again (after a schema change or a manual reprocess), refreshed while there are some;
 * for lists and pages that mark those documents "Reprocessing".
 */
export function useReprocessingDocuments(pollMs = 10000, idlePollMs = 15000) {
  const [items, setItems] = useState<ReprocessingDocument[]>([]);
  useEffect(() => {
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const tick = async () => {
      if (timer) { clearTimeout(timer); timer = undefined; }
      try {
        const next = await getReprocessing();
        if (stopped) return;
        setItems(next);
        // While nothing is reprocessing it still checks now and then: a schema change saved on another page (or by another user)
        // sends documents back without this page knowing.
        timer = setTimeout(() => { void tick(); }, next.length > 0 ? pollMs : idlePollMs);
      } catch {
        // No list when the server cannot say; nothing is marked.
      }
    };
    const refresh = () => { void tick(); };
    listeners.add(refresh);
    void tick();
    return () => { stopped = true; listeners.delete(refresh); if (timer) clearTimeout(timer); };
  }, [pollMs, idlePollMs]);
  return items;
}

/** Review queue notice: documents sent back for processing leave the queue and come back with a fresh review. */
export function ReprocessingNotice() {
  const items = useReprocessingDocuments();
  if (items.length === 0) return null;
  return (
    <div role="status" aria-live="polite" className="schema-editor__banner schema-editor__banner--warning" style={{ marginBottom: 12 }}>
      <b>Reprocessing {items.length} document{items.length === 1 ? '' : 's'}.</b> {items.length === 1 ? 'It returns' : 'They return'} to this queue with a fresh review when done:{' '}
      {items.slice(0, 5).map((d) => d.fileName).join(', ')}{items.length > 5 ? ` and ${items.length - 5} more` : ''}.
    </div>
  );
}
