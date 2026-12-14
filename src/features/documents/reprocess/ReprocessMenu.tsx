import { useEffect, useRef, useState } from 'react';
import { getReprocessCandidateCount, type ReprocessResult, type ReprocessScope } from '@/services/document.service';
import { ReprocessDialog, type ReprocessGroup } from './ReprocessDialog';

const GROUPS: { scope: ReprocessScope; label: string; hint: string }[] = [
  { scope: 'unclassified', label: 'Unclassified Documents', hint: 'Type Unknown; use after adding a schema' },
  { scope: 'failed', label: 'Failed Documents', hint: 'Processing failed' },
  { scope: 'notApproved', label: 'All Documents Not Approved', hint: 'In review, failed or rejected; use after deleting a schema' },
];

/**
 * "Reprocess ▾" on the Documents list: reprocesses a whole group of documents (across all pages) so they are classified against the
 * current schemas. Approved documents are never included. Shows how many documents a group has before anything starts.
 */
export function ReprocessMenu({ onDone }: { onDone: (result: ReprocessResult) => void }) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState<ReprocessScope | null>(null);
  const [group, setGroup] = useState<ReprocessGroup | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return undefined;
    const close = (e: MouseEvent) => { if (root.current && !root.current.contains(e.target as Node)) setOpen(false); };
    const escape = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', escape);
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', escape); };
  }, [open]);

  const choose = async (option: (typeof GROUPS)[number]) => {
    setOpen(false);
    setMessage(null);
    setLoading(option.scope);
    try {
      const count = await getReprocessCandidateCount(option.scope);
      if (count === 0) setMessage(`There are no ${option.label.toLowerCase()} to reprocess.`);
      else setGroup({ scope: option.scope, label: option.label, count });
    } catch (e) {
      setMessage(e instanceof Error && e.message ? e.message : 'Unable to count the documents. Please try again.');
    } finally {
      setLoading(null);
    }
  };

  return (
    <div ref={root} style={{ position: 'relative', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
      <button type="button" className="e-btn e-secondary repository-inbox__action-button" aria-haspopup="menu" aria-expanded={open}
        disabled={loading !== null} aria-busy={loading !== null} onClick={() => setOpen((v) => !v)}>
        {loading ? 'Counting…' : 'Reprocess ▾'}
      </button>
      {open && (
        <div role="menu" aria-label="Reprocess documents" style={{ position: 'absolute', top: '100%', right: 0, zIndex: 20, marginTop: 4, minWidth: 300,
          background: 'var(--surface, #fff)', border: '1px solid var(--line, #e5e7eb)', borderRadius: 6, boxShadow: '0 6px 18px rgba(0,0,0,.12)', padding: 4 }}>
          {GROUPS.map((o) => (
            <button key={o.scope} type="button" role="menuitem" onClick={() => void choose(o)}
              style={{ display: 'block', width: '100%', textAlign: 'left', padding: '6px 10px', border: 0, background: 'transparent', cursor: 'pointer', borderRadius: 4 }}>
              <b>{o.label}</b>
              <span className="muted" style={{ display: 'block', fontSize: 12 }}>{o.hint}</span>
            </button>
          ))}
        </div>
      )}
      {message ? <span role="status" className="muted">{message}</span> : null}
      {group ? (
        <ReprocessDialog group={group} onClose={() => setGroup(null)} onDone={(result) => { setGroup(null); onDone(result); }} />
      ) : null}
    </div>
  );
}
