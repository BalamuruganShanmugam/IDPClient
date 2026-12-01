import { useState, type ReactNode } from 'react';
import { fullEndpoint, maskedCredential, when } from './apiSourceRules';
import { SNIPPET_LANGUAGES, buildSnippet, type SnippetLanguage } from './apiSourceSnippets';
import type { ApiIntakeSettings, ApiSourceDto } from './apiSourcesApi';

export type CredentialKind = 'apiKey' | 'hmacSecret';

/** Values shown once. Held only in component memory; never stored in the browser. */
export type Revealed = { sourceId: string; apiKey?: string; hmacSecret?: string; copiedKey: boolean; copiedSecret: boolean };

export const hasUncopied = (r: Revealed | null) => !!r && ((!!r.apiKey && !r.copiedKey) || (!!r.hmacSecret && !r.copiedSecret));

export async function copyText(text: string) {
  try {
    await navigator.clipboard?.writeText(text);
  } catch {
    // Clipboard blocked by the browser: the value stays on screen to copy by hand.
  }
}

type Props = {
  source?: ApiSourceDto;
  settings?: ApiIntakeSettings;
  previewSigning: boolean;
  revealed: Revealed | null;
  canManage: boolean;
  onCopied: (kind: CredentialKind) => void;
  onRegenerate: (kind: CredentialKind) => void;
  onRevoke: (kind: CredentialKind) => void;
  onDone: () => void;
  onNotice: (text: string) => void;
  /** Rendered inside a dialog: no card wrapper, heading or Done button (the dialog owns them). */
  embedded?: boolean;
};

const LABEL: Record<CredentialKind, string> = { apiKey: 'API key', hmacSecret: 'HMAC secret' };

/** UI-02: right panel. Before save: placeholder. Just saved/regenerated: full values once. Later: masked values. */
export function ConnectionDetails({ source, settings, previewSigning, revealed, canManage, onCopied, onRegenerate, onRevoke, onDone, onNotice, embedded }: Props) {
  const [language, setLanguage] = useState<SnippetLanguage>('curl');

  if (!source) {
    return (
      <section className="card" aria-labelledby="api-source-details">
        <h2 id="api-source-details">2. Connection details</h2>
        <p className="muted">Generated after you save.</p>
        <div className="api-source-placeholder">
          <b>Connection details appear after you save.</b>
          <p className="muted">You'll get an endpoint{previewSigning ? ', an API key and an HMAC secret' : ' and an API key'}. Secrets are shown once.</p>
        </div>
      </section>
    );
  }

  const shown = revealed && revealed.sourceId === source.id ? revealed : null;
  const endpoint = fullEndpoint(source.endpointPath, settings?.publicBaseUrl);

  function credential(kind: CredentialKind, prefix: string, last4: string | null | undefined, previousUntil: string | null | undefined) {
    const label = LABEL[kind];
    const value = kind === 'apiKey' ? shown?.apiKey : shown?.hmacSecret;
    if (value) {
      return (
        <div className="api-source-cred">
          <div className="api-source-cred__head"><b>{label}</b><span className="pill p-warn">Shown once</span></div>
          <div className="api-source-cred__value api-source-cred__value--secret">
            <code>{value}</code>
            <button type="button" className="secondary-button" aria-label={`Copy ${label}`}
              onClick={() => { void copyText(value); onCopied(kind); onNotice(`${label} copied.`); }}>Copy</button>
          </div>
          <p className="api-source-cred__warn">Copy this {label} now. It will not be shown again.</p>
        </div>
      );
    }

    return (
      <div className="api-source-cred">
        <div className="api-source-cred__head">
          <b>{label}</b><span className="spacer" />
          {canManage ? <button type="button" className="secondary-button" onClick={() => onRegenerate(kind)}>Regenerate</button> : null}
        </div>
        <div className="api-source-cred__value"><code>{maskedCredential(prefix, last4)}</code></div>
        {previousUntil ? (
          <div className="api-source-rotation">
            <span>The previous {label} still works until {when(previousUntil)}.</span>
            {canManage ? <button type="button" className="secondary-button" onClick={() => onRevoke(kind)}>Revoke now</button> : null}
          </div>
        ) : null}
      </div>
    );
  }

  const signingText = source.signingEnabled
    ? `HMAC-SHA256 of {timestamp}.{raw body}, sent as X-Signature: sha256=<hex> with X-Timestamp; ${(settings?.signatureWindowSeconds ?? 300) / 60}-minute window`
    : 'Off';

  return (
    <Wrapper embedded={!!embedded}>
      <div className="api-source-form">
        {shown ? <div className="api-source-ready" role="status"><b>Source ready</b><span>{source.name}</span></div> : null}

        <div className="api-source-cred">
          <div className="api-source-cred__head"><b>Endpoint</b></div>
          <div className="api-source-cred__value">
            <code>POST {endpoint}</code>
            <button type="button" className="secondary-button" aria-label="Copy endpoint"
              onClick={() => { void copyText(endpoint); onNotice('Endpoint copied.'); }}>Copy</button>
          </div>
        </div>

        {credential('apiKey', 'bdi_', source.apiKeyLast4, source.previousApiKeyExpiresOn)}
        {source.signingEnabled ? credential('hmacSecret', 'bdi_hs_', source.hmacSecretLast4, source.previousHmacSecretExpiresOn) : null}

        <div>
          <b>Connection summary</b>
          <div className="tw">
            <table className="api-source-summary" aria-label="Connection summary">
              <tbody>
                <tr><td>Authentication</td><td>API key in <code>X-Api-Key</code></td></tr>
                <tr><td>Signing</td><td>{signingText}</td></tr>
                <tr><td>Retries</td><td>Optional <code>Idempotency-Key</code> header; repeats within {settings?.idempotencyDays ?? 7} days return the original result</td></tr>
                <tr><td>Content</td><td><code>multipart/form-data</code>, field <code>file</code>, one file per request</td></tr>
                <tr><td>Formats and limits</td><td>PDF, JPG, PNG · up to {source.maxFileSizeMb} MB · up to {settings?.maxPagesPerDocument ?? 500} pages</td></tr>
                <tr><td>Allowed IPs</td><td>{source.allowedIpRanges.length ? source.allowedIpRanges.join(', ') : 'Any address'}</td></tr>
                <tr><td>Response</td><td><code>202 Accepted</code> with <code>documentId</code> and <code>statusUrl</code></td></tr>
              </tbody>
            </table>
          </div>
        </div>

        <div>
          <div className="api-source-cred__head">
            <b>Example request</b><span className="spacer" />
            <div className="api-source-langs" role="group" aria-label="Language">
              {SNIPPET_LANGUAGES.map((l) => (
                <button key={l.value} type="button" aria-pressed={language === l.value} onClick={() => setLanguage(l.value)}>{l.label}</button>
              ))}
            </div>
          </div>
          <pre className="api-source-code" data-testid="api-source-snippet">{buildSnippet(language, endpoint, source.signingEnabled)}</pre>
          <button type="button" className="secondary-button"
            onClick={() => { void copyText(buildSnippet(language, endpoint, source.signingEnabled)); onNotice('Example copied.'); }}>Copy example</button>
          <small className="muted"> Credentials are read from environment variables, never pasted into code.</small>
        </div>

        {shown && !embedded ? (
          <div className="review-dialog__actions"><button type="button" className="button primary" onClick={onDone}>Done</button></div>
        ) : null}
      </div>
    </Wrapper>
  );
}

function Wrapper({ embedded, children }: { embedded: boolean; children: ReactNode }) {
  if (embedded) return <div>{children}</div>;
  return (
    <section className="card" aria-labelledby="api-source-details">
      <h2 id="api-source-details">2. Connection details</h2>
      <p className="muted">Share these with the integration team.</p>
      {children}
    </section>
  );
}

