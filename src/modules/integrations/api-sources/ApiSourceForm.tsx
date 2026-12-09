import { FILE_TYPES, ipLines, type ApiSourceDraft } from './apiSourceRules';

type Props = {
  draft: ApiSourceDraft;
  errors: Record<string, string>;
  readOnly: boolean;
  isNew: boolean;
  saving: boolean;
  maxPages: number;
  onChange: (patch: Partial<ApiSourceDraft>) => void;
  onSave: () => void;
  onCancel: () => void;
};

function Help({ id, error, text }: { id: string; error?: string; text: string }) {
  return error ? <p id={id} className="review-dialog__error" role="alert">{error}</p> : <small id={id} className="muted">{text}</small>;
}

/** UI-01: left panel. */
export function ApiSourceForm({ draft, errors, readOnly, isNew, saving, maxPages, onChange, onSave, onCancel }: Props) {
  const ipCount = ipLines(draft.allowedIpRanges).length;
  return (
    <section className="card" aria-labelledby="api-source-config">
      <h2 id="api-source-config">1. Configure source</h2>
      <p className="muted">How Bold IDP receives documents from this system.</p>
      <div className="api-source-form">
        <div>
          <label htmlFor="as-name">Name *</label>
          <input id="as-name" type="text" maxLength={100} value={draft.name} disabled={readOnly} placeholder="For example, AP Invoice API"
            aria-invalid={!!errors.name} aria-describedby="as-name-help" onChange={(e) => onChange({ name: e.target.value })} />
          <Help id="as-name-help" error={errors.name} text="3 to 100 characters, unique in your tenant." />
        </div>

        <div className="api-source-section">
          <b>Authentication</b>
          <div className="api-source-fixed"><span><b>API key</b> in the <code>X-Api-Key</code> header</span></div>
          <small className="muted">Generated after saving and scoped to this source only.</small>
          <label htmlFor="as-signing">
            <input id="as-signing" type="checkbox" checked={draft.signingEnabled} disabled={readOnly} onChange={(e) => onChange({ signingEnabled: e.target.checked })} />
            {' '}Require HMAC signature
          </label>
          <small className="muted">
            Callers also sign each request body with HMAC-SHA256 and send <code>X-Timestamp</code> and <code>X-Signature</code>. Requests older than 5 minutes are refused.
          </small>
        </div>

        <div>
          <label htmlFor="as-size">Max file size (MB)</label>
          <input id="as-size" type="number" min={1} max={100} step={1} value={draft.maxFileSizeMb} disabled={readOnly}
            aria-invalid={!!errors.maxFileSizeMb} aria-describedby="as-size-help" onChange={(e) => onChange({ maxFileSizeMb: e.target.value })} />
          <Help id="as-size-help" error={errors.maxFileSizeMb} text="1 to 100 MB." />
        </div>

        <div className="api-source-section">
          <b>Accepted files</b>
          <div className="api-source-badges">{FILE_TYPES.map((t) => <span key={t} className="pill p-ok">{t}</span>)}</div>
          <small className="muted">
            Send one file per request as <code>multipart/form-data</code> in the field <code>file</code>. Up to {maxPages} pages per document.
          </small>
        </div>

        {!readOnly ? (
          <div className="review-dialog__actions">
            <button type="button" className="secondary-button" onClick={onCancel}>Cancel</button>
            <button type="button" className="button primary" disabled={saving || draft.name.trim().length < 3} onClick={onSave}>
              {isNew ? 'Save & generate credentials' : 'Save changes'}
            </button>
          </div>
        ) : null}
      </div>
    </section>
  );
}
