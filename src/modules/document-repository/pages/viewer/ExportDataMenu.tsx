import { useEffect, useRef, useState } from 'react';
import { RepositoryApi, type DocumentExportFormat } from '@/services/document.service';

const OPTIONS: { format: DocumentExportFormat; label: string; hint: string }[] = [
  { format: 'json', label: 'JSON', hint: 'Nested, tables as arrays' },
  { format: 'xml', label: 'XML', hint: 'Nested, table rows as <Row>' },
  { format: 'csv', label: 'CSV', hint: 'One row, table values as LineItems[1].Amount' },
  { format: 'xlsx', label: 'Excel', hint: 'Document sheet plus one sheet per table' },
];

type Props = { documentId: string | undefined; fileName: string; disabled?: boolean };

/**
 * "Export Data": downloads the document's data shaped like its schema, in the chosen format. Destination field mappings
 * (REST API, SFTP, Database) are not applied. Approved values once approved; before that the current review or extracted values.
 */
export function ExportDataMenu({ documentId, fileName, disabled }: Props) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState<DocumentExportFormat | null>(null);
  const [error, setError] = useState<string | null>(null);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return undefined;
    const close = (e: MouseEvent) => { if (root.current && !root.current.contains(e.target as Node)) setOpen(false); };
    const escape = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', escape);
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', escape); };
  }, [open]);

  const run = async (format: DocumentExportFormat) => {
    if (!documentId) return;
    setOpen(false);
    setBusy(format);
    setError(null);
    try {
      await RepositoryApi.exportDocumentData(documentId, format, fileName.replace(/\.[^.]+$/, '') || 'document');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Export failed.');
    } finally {
      setBusy(null);
    }
  };

  return (
    <div ref={root} style={{ position: 'relative', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
      <button type="button" className="secondary-button" aria-haspopup="menu" aria-expanded={open} disabled={disabled || !documentId || busy !== null}
        aria-busy={busy !== null} onClick={() => setOpen((v) => !v)}>
        {busy ? `Exporting ${OPTIONS.find((o) => o.format === busy)?.label}…` : 'Export Data ▾'}
      </button>
      {open && (
        <div role="menu" aria-label="Export data as" style={{ position: 'absolute', top: '100%', right: 0, zIndex: 20, marginTop: 4, minWidth: 260,
          background: 'var(--surface, #fff)', border: '1px solid var(--line, #e5e7eb)', borderRadius: 6, boxShadow: '0 6px 18px rgba(0,0,0,.12)', padding: 4 }}>
          {OPTIONS.map((o) => (
            <button key={o.format} type="button" role="menuitem" onClick={() => void run(o.format)}
              style={{ display: 'block', width: '100%', textAlign: 'left', padding: '6px 10px', border: 0, background: 'transparent', cursor: 'pointer', borderRadius: 4 }}>
              <b>{o.label}</b> <span className="muted" style={{ fontSize: 12 }}>{o.hint}</span>
            </button>
          ))}
        </div>
      )}
      {error ? <span role="alert" className="muted">{error}</span> : null}
    </div>
  );
}
