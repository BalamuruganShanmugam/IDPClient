import type { SchemaChangeImpact } from '../../api/schemaArtifactApi';

type Props = {
  impact: SchemaChangeImpact;
  /** Old paths of guessed renames that the person marked as a removal plus a new field. */
  notRenamed: string[];
  busy: boolean;
  onToggleRename: (oldPath: string, isRename: boolean) => void;
  onCancel: () => void;
  onConfirm: () => void;
};

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/**
 * Shown before a schema save that changes anything extraction uses: fields, aliases, confidence thresholds, required flags or rules. Lists the field changes (a guessed rename can be turned into removed + added),
 * the business rules that follow them, each destination whose field mapping follows, and the documents under review that are
 * processed again.
 */
export function SchemaChangeDialog({ impact, notRenamed, busy, onToggleRename, onCancel, onConfirm }: Props) {
  const { changes, destinations, documents } = impact;
  // A rename the person rejected shows as the removal it now is; the field it was paired with is listed as added.
  const separated = new Set(notRenamed.map((p) => p.toLowerCase()));
  return (
    <section role="alertdialog" aria-modal="true" aria-label="Schema change dialog" className="schema-editor__confirm" style={{ width: 'min(640px, 94vw)', maxHeight: '86vh', overflow: 'auto' }}>
      <h2 style={{ margin: 0 }}>Apply these schema changes?</h2>
      <p style={{ margin: 0 }}>Saving updates the {impact.schemaName} schema everywhere it is used. Extraction and review use these settings, so documents under review are processed again.</p>

      <div>
        <h3 style={{ fontSize: 14, margin: '4px 0' }}>Schema changes</h3>
        <ul aria-label="Schema changes" style={{ margin: 0, paddingLeft: 18 }}>
          {changes.map((c) => (
            <li key={`${c.kind}:${c.path}`}>
              {c.text}
              {c.kind === 'Renamed' || separated.has(c.path.toLowerCase()) ? (
                <label style={{ display: 'block', fontSize: 12 }}>
                  <input type="checkbox" aria-label={`Treat ${c.path} as renamed`} checked={c.kind === 'Renamed'} disabled={busy}
                    onChange={(e) => onToggleRename(c.path, e.target.checked)} />{' '}
                  It is the same field, renamed (keeps its mappings). Untick if {c.path} was removed and a new field added.
                </label>
              ) : null}
            </li>
          ))}
        </ul>
      </div>

      {impact.rules && impact.rules.length > 0 ? (
        <div>
          <h3 style={{ fontSize: 14, margin: '4px 0' }}>Business rules</h3>
          <ul aria-label="Business rule changes" style={{ margin: 0, paddingLeft: 18 }}>{impact.rules.map((r) => <li key={r}>{r}</li>)}</ul>
        </div>
      ) : null}

      <div>
        <h3 style={{ fontSize: 14, margin: '4px 0' }}>Destinations</h3>
        {destinations.length === 0 ? <p style={{ margin: 0 }} className="muted">No destination field mapping needs to change.</p> : (
          <ul aria-label="Destinations affected" style={{ margin: 0, paddingLeft: 18 }}>
            {destinations.map((d) => (
              <li key={d.id}>
                <b>{d.name}</b> <span className="muted">({d.type === 'RESTWebhook' ? 'REST API' : d.type === 'SqlDatabase' ? 'Database' : d.type}{d.enabled ? '' : ', disabled'})</span>
                <ul style={{ margin: 0, paddingLeft: 18 }}>{d.notes.map((n) => <li key={n}>{n}</li>)}</ul>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div>
        <h3 style={{ fontSize: 14, margin: '4px 0' }}>Documents</h3>
        {documents.underReview === 0 ? <p style={{ margin: 0 }} className="muted">No {impact.schemaName} document is waiting for review. Approved documents are not changed.</p> : (
          <>
            <p style={{ margin: 0 }}>
              <b>{plural(documents.underReview, 'document')}</b> under review will be processed again against the new schema and get a fresh review. Approved documents are not changed.
            </p>
            {documents.withSavedEdits > 0 || documents.openNow > 0 ? (
              <p role="alert" style={{ margin: '4px 0 0' }}>
                {documents.withSavedEdits > 0 ? `${plural(documents.withSavedEdits, 'review has', 'reviews have')} saved edits that will be replaced. ` : ''}
                {documents.openNow > 0 ? `${plural(documents.openNow, 'review is', 'reviews are')} open by a reviewer right now.` : ''}
              </p>
            ) : null}
          </>
        )}
      </div>

      <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
        <button type="button" className="secondary-button" disabled={busy} onClick={onCancel}>Cancel</button>
        <button type="button" className="primary-button" disabled={busy} aria-busy={busy} onClick={onConfirm}>{busy ? 'Saving…' : 'Save and apply'}</button>
      </div>
    </section>
  );
}
