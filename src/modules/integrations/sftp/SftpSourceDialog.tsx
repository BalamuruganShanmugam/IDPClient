import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ApiError } from '@/services/apiClient';
import {
  AFTER_IMPORT_LABELS, AUTH_METHOD_LABELS, SFTP_FILE_TYPES, SFTP_POLL_OPTIONS, connectionSignature, keyFileError, newSftpDraft, sftpPollLabel, usesKey,
  usesPassword, validateSftpDraft, type SftpAfterImport, type SftpAuthMethod, type SftpSourceDraft,
} from './sftpSourceRules';
import { draftFromSftpSource, testSftpSource, type SftpSourceDto, type SftpTestResult } from './sftpSourcesApi';
import { useSaveSftpSource, useSftpSettings } from './useSftpSources';
import { useEnvironmentVariables } from '../environment/useEnvironmentVariables';

const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';
const CHECK_MARK = { Passed: '✓', Failed: '✗', Warning: '!' } as const;
/** Fields the test needs; other field errors do not block a test. */
const TEST_FIELDS = ['host', 'port', 'username', 'password', 'privateKey', 'hostKeyFingerprint', 'sourceFolder', 'processedFolder', 'failedFolder'];

function FieldError({ id, message }: { id: string; message?: string }) {
  return message ? <p id={id} className="review-dialog__error" role="alert">{message}</p> : null;
}

function readText(file: File): Promise<string> {
  if (typeof file.text === 'function') return file.text();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(new Error('The key file could not be read.'));
    reader.readAsText(file);
  });
}

/** Add or edit an SFTP source (S-009F client). `source` null means add. */
export function SftpSourceDialog({ open, source, onClose }: { open: boolean; source: SftpSourceDto | null; onClose: () => void }) {
  const [draft, setDraft] = useState<SftpSourceDraft>(() => (source ? draftFromSftpSource(source) : newSftpDraft()));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [test, setTest] = useState<SftpTestResult | null>(null);
  const [passedSignature, setPassedSignature] = useState<string | null>(null);
  const [testing, setTesting] = useState(false);
  const [replacePassword, setReplacePassword] = useState(false);
  const [passwordMode, setPasswordMode] = useState<'manual' | 'env'>('manual');
  const [replaceKey, setReplaceKey] = useState(false);
  const panel = useRef<HTMLDivElement | null>(null);
  const initialSignature = useRef('');
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const save = useSaveSftpSource();
  const settings = useSftpSettings();
  const { data: envVars = [] } = useEnvironmentVariables();

  useEffect(() => {
    if (!open) return;
    const start = source ? draftFromSftpSource(source) : newSftpDraft();
    setDraft(start);
    initialSignature.current = connectionSignature(start);
    setErrors({});
    setServerError(null);
    setTest(null);
    setPassedSignature(null);
    setReplacePassword(false);
    setPasswordMode(start.password?.startsWith('env:') ? 'env' : 'manual');
    setReplaceKey(false);
    save.reset();
  }, [open, source]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!open) return undefined;
    const previous = document.activeElement as HTMLElement | null;
    panel.current?.querySelector<HTMLElement>(FOCUSABLE)?.focus();
    return () => { previous?.focus?.(); };
  }, [open]);

  if (!open) return null;

  const editing = Boolean(source);
  const saved = { hasPassword: Boolean(source?.hasPassword), hasPrivateKey: Boolean(source?.hasPrivateKey) };
  const showSavedPassword = editing && saved.hasPassword && !replacePassword && draft.password === undefined;
  const showSavedKey = editing && saved.hasPrivateKey && !replaceKey && draft.privateKey === undefined;
  const signature = connectionSignature(draft);
  const testPassedForCurrent = passedSignature === signature;
  const connectionChanged = signature !== initialSignature.current;

  const update = (patch: Partial<SftpSourceDraft>) => { setDraft((d) => ({ ...d, ...patch })); setTest(null); };

  function onKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    if (event.key === 'Escape') { event.stopPropagation(); closeRef.current(); return; }
    if (event.key !== 'Tab' || !panel.current) return;
    const items = Array.from(panel.current.querySelectorAll<HTMLElement>(FOCUSABLE));
    if (items.length === 0) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  }

  async function onKeyFile(file: File | undefined) {
    if (!file) return;
    const problem = keyFileError(file);
    if (problem) { setErrors((e) => ({ ...e, privateKey: problem })); return; }
    try {
      const text = await readText(file);
      setErrors(({ privateKey: _drop, ...rest }) => rest);
      update({ privateKey: text, privateKeyFileName: file.name });
    } catch (error) {
      setErrors((e) => ({ ...e, privateKey: error instanceof Error ? error.message : 'The key file could not be read.' }));
    }
  }

  async function runTest() {
    const found = validateSftpDraft(draft, saved);
    const blocking = Object.fromEntries(Object.entries(found).filter(([field]) => TEST_FIELDS.includes(field)));
    setErrors(blocking);
    if (Object.keys(blocking).length > 0) return;
    setTesting(true);
    const testedSignature = signature;
    try {
      const result = await testSftpSource(draft, source?.id);
      // The server sends the key it was shown as `hostKey` (SftpTestResultDto); a first successful test fills in the fingerprint to trust.
      if (result.succeeded && result.hostKey?.fingerprint && !draft.hostKeyFingerprint) {
        const fingerprint = result.hostKey.fingerprint;
        const nextDraft = { ...draft, hostKeyFingerprint: fingerprint };
        setDraft(nextDraft);
        setPassedSignature(connectionSignature(nextDraft));
        setTest({
          ...result,
          checks: result.checks.map((c) => (c.name === 'Host key' ? { ...c, status: 'Passed', detail: `Verified (${fingerprint})` } : c)),
        });
      } else {
        setPassedSignature(result.succeeded ? testedSignature : null);
        setTest(result);
      }
    } catch (error) {
      setTest({ succeeded: false, checks: [{ name: 'Connection', status: 'Failed', detail: error instanceof Error ? error.message : 'Test failed.' }] });
      setPassedSignature(null);
    } finally {
      setTesting(false);
    }
  }

  function trustHostKey(fingerprint: string) {
    setDraft((d) => ({ ...d, hostKeyFingerprint: fingerprint }));
    setErrors(({ hostKeyFingerprint: _drop, ...rest }) => rest);
    // The fingerprint was read from this server during the passing test, so the test still holds.
    setPassedSignature((current) => (current ? connectionSignature({ ...draft, hostKeyFingerprint: fingerprint }) : current));
  }

  async function submit(start: boolean) {
    const found = validateSftpDraft(draft, saved);
    setErrors(found);
    setServerError(null);
    if (Object.keys(found).length > 0) return;
    const needsTest = start ? !testPassedForCurrent : editing && draft.enabled && connectionChanged && !testPassedForCurrent;
    if (needsTest) {
      setServerError('Run Test connection and make sure it passes before starting this source.');
      return;
    }
    try {
      await save.mutateAsync({ id: source?.id, draft: { ...draft, enabled: editing ? draft.enabled : start } });
      closeRef.current();
    } catch (error) {
      if (error instanceof ApiError && error.fieldErrors.length) {
        setErrors(Object.fromEntries(error.fieldErrors.map((e) => [e.field.replace(/^.*\./, ''), e.message])));
      }
      setServerError(error instanceof Error ? error.message : 'The SFTP source could not be saved.');
    }
  }

  const describedBy = (field: string) => (errors[field] ? `sftp-${field}-error` : undefined);
  const trimmedFingerprint = draft.hostKeyFingerprint.trim();
  const offeredKey = test?.hostKey && test.hostKey.fingerprint !== trimmedFingerprint ? test.hostKey : null;

  return createPortal(
    <div className="review-dialog__overlay" onKeyDown={onKeyDown}>
      <div ref={panel} className="review-dialog review-dialog--wide email-source-dialog" role="dialog" aria-modal="true" aria-labelledby="sftp-title" tabIndex={-1}>
        <header className="review-dialog__header">
          <h2 id="sftp-title" className="review-dialog__title">{editing ? 'Edit SFTP source' : 'Add SFTP source'}</h2>
          <button type="button" className="review-dialog__close" aria-label="Close" onClick={onClose}>×</button>
        </header>

        <div className="review-dialog__body email-source-form">
          {settings.data && !settings.data.enabled ? (
            <p className="schema-editor__banner schema-editor__banner--warning" role="note">SFTP sources are turned off on this server. Ask your administrator to enable <code>SftpIntake:Enabled</code>.</p>
          ) : null}

          <section className="email-source-form__section" aria-labelledby="sftp-general">
            <h3 id="sftp-general">General</h3>
            <label htmlFor="sftp-name">Connection name *</label>
            <input id="sftp-name" className="email-source-form__input" maxLength={100} value={draft.name} placeholder="Vendor invoice SFTP"
              aria-invalid={Boolean(errors.name)} aria-describedby={describedBy('name')} onChange={(e) => update({ name: e.target.value })} />
            <FieldError id="sftp-name-error" message={errors.name} />
          </section>

          <section className="email-source-form__section" aria-labelledby="sftp-connection">
            <h3 id="sftp-connection">Connection</h3>
            <div className="sftp-form__grid">
              <div>
                <label htmlFor="sftp-host">Host *</label>
                <input id="sftp-host" className="email-source-form__input" value={draft.host} placeholder="sftp.company.com" autoComplete="off"
                  aria-invalid={Boolean(errors.host)} aria-describedby={describedBy('host')} onChange={(e) => update({ host: e.target.value })} />
                <FieldError id="sftp-host-error" message={errors.host} />
              </div>
              <div>
                <label htmlFor="sftp-port">Port *</label>
                <input id="sftp-port" className="email-source-form__input" inputMode="numeric" value={draft.port}
                  aria-invalid={Boolean(errors.port)} aria-describedby={describedBy('port')} onChange={(e) => update({ port: e.target.value })} />
                <FieldError id="sftp-port-error" message={errors.port} />
              </div>
            </div>
            <label htmlFor="sftp-username">Username *</label>
            <input id="sftp-username" className="email-source-form__input" value={draft.username} autoComplete="off"
              aria-invalid={Boolean(errors.username)} aria-describedby={describedBy('username')} onChange={(e) => update({ username: e.target.value })} />
            <FieldError id="sftp-username-error" message={errors.username} />
            <label htmlFor="sftp-auth">Authentication method *</label>
            <select id="sftp-auth" className="review-dialog__select" value={draft.authMethod} onChange={(e) => update({ authMethod: e.target.value as SftpAuthMethod })}>
              {(Object.keys(AUTH_METHOD_LABELS) as SftpAuthMethod[]).map((m) => <option key={m} value={m}>{AUTH_METHOD_LABELS[m]}</option>)}
            </select>

            {usesPassword(draft.authMethod) ? (
              <>
                <label htmlFor="sftp-password">Password *</label>
                {showSavedPassword ? (
                  <div className="sftp-form__saved">
                    <span className="pill p-ok">Saved</span>
                    <button type="button" className="secondary-button" onClick={() => setReplacePassword(true)}>Replace</button>
                  </div>
                ) : (
                  <>
                    <div style={{ display: 'flex', gap: 12, marginBottom: 6 }}>
                      <label className="tog">
                        <input
                          type="radio"
                          name="sftp-password-mode"
                          checked={passwordMode === 'manual'}
                          onChange={() => {
                            setPasswordMode('manual');
                            if (draft.password?.startsWith('env:')) update({ password: undefined });
                          }}
                        />
                        Type or paste password
                      </label>
                      <label className="tog">
                        <input
                          type="radio"
                          name="sftp-password-mode"
                          checked={passwordMode === 'env'}
                          onChange={() => {
                            setPasswordMode('env');
                            if (!draft.password?.startsWith('env:')) update({ password: undefined });
                          }}
                        />
                        Saved secret
                      </label>
                    </div>
                    {passwordMode === 'env' ? (
                      <select
                        id="sftp-password"
                        aria-label="Password *"
                        className="review-dialog__select"
                        value={draft.password?.startsWith('env:') ? draft.password : ''}
                        aria-invalid={Boolean(errors.password)}
                        aria-describedby={describedBy('password')}
                        onChange={(e) => update({ password: e.target.value || undefined })}
                      >
                        <option value="">Select an environment variable...</option>
                        {envVars.map((v) => (
                          <option key={v.id} value={`env:${v.name}`}>env:{v.name}{v.description ? ` (${v.description})` : ''}</option>
                        ))}
                      </select>
                    ) : (
                      <input id="sftp-password" type="password" className="email-source-form__input" autoComplete="new-password" value={draft.password ?? ''}
                        placeholder={editing && saved.hasPassword ? 'Enter a new password' : ''} aria-invalid={Boolean(errors.password)} aria-describedby={describedBy('password')}
                        onChange={(e) => update({ password: e.target.value || undefined })} />
                    )}
                  </>
                )}
                <FieldError id="sftp-password-error" message={errors.password} />
              </>
            ) : null}

            {usesKey(draft.authMethod) ? (
              <>
                <label htmlFor="sftp-key">Private key file *</label>
                {showSavedKey ? (
                  <div className="sftp-form__saved">
                    <span className="pill p-ok">Saved</span>
                    {source?.privateKeyInfo ? <small className="sftp-form__fingerprint">{source.privateKeyInfo}</small> : null}
                    <button type="button" className="secondary-button" onClick={() => setReplaceKey(true)}>Replace</button>
                  </div>
                ) : (
                  <>
                    <input id="sftp-key" type="file" accept=".pem,.key,.ppk,*" aria-invalid={Boolean(errors.privateKey)} aria-describedby={describedBy('privateKey')}
                      onChange={(e) => { void onKeyFile(e.target.files?.[0]); }} />
                    {draft.privateKeyFileName ? <small className="muted">Selected: {draft.privateKeyFileName}</small> : null}
                  </>
                )}
                <FieldError id="sftp-privateKey-error" message={errors.privateKey} />
                <p className="muted">OpenSSH, PEM, PKCS#8 or PuTTY (.ppk) key; RSA, ECDSA or Ed25519. The key is stored encrypted and never shown again.</p>
                <label htmlFor="sftp-passphrase">Key passphrase</label>
                <input id="sftp-passphrase" type="password" className="email-source-form__input" autoComplete="new-password" value={draft.passphrase ?? ''}
                  placeholder={editing && source?.hasPrivateKeyPassphrase ? 'Saved; enter a new one to replace it' : 'Only if the key is encrypted'}
                  onChange={(e) => update({ passphrase: e.target.value || undefined })} />
              </>
            ) : null}
          </section>

          <section className="email-source-form__section" aria-labelledby="sftp-import">
            <h3 id="sftp-import">Import settings</h3>
            <label htmlFor="sftp-source-folder">Source folder *</label>
            <input id="sftp-source-folder" className="email-source-form__input sftp-form__fingerprint" value={draft.sourceFolder}
              aria-invalid={Boolean(errors.sourceFolder)} aria-describedby={describedBy('sourceFolder')} onChange={(e) => update({ sourceFolder: e.target.value })} />
            <FieldError id="sftp-sourceFolder-error" message={errors.sourceFolder} />
            <label className="email-source-form__check">
              <input type="checkbox" checked={draft.includeSubfolders} onChange={(e) => update({ includeSubfolders: e.target.checked })} /> Include subfolders
            </label>
            <p className="muted">
              Imports {SFTP_FILE_TYPES.join(', ')} files (JPEG included) up to {settings.data?.maxFileSizeMb ?? 50} MB. Files are read once their size has not changed for 30 seconds,
              so uploads in progress are never picked up. Other files are left in place.
            </p>
          </section>

          <section className="email-source-form__section" aria-labelledby="sftp-after">
            <h3 id="sftp-after">After import</h3>
            <label htmlFor="sftp-action">Action *</label>
            <select id="sftp-action" className="review-dialog__select" value={draft.afterImport} onChange={(e) => update({ afterImport: e.target.value as SftpAfterImport })}>
              {(Object.keys(AFTER_IMPORT_LABELS) as SftpAfterImport[]).map((a) => <option key={a} value={a}>{AFTER_IMPORT_LABELS[a]}</option>)}
            </select>
            {draft.afterImport === 'Move' ? (
              <>
                <label htmlFor="sftp-processed">Processed folder *</label>
                <input id="sftp-processed" className="email-source-form__input sftp-form__fingerprint" value={draft.processedFolder} aria-invalid={Boolean(errors.processedFolder)}
                  aria-describedby={describedBy('processedFolder')} onChange={(e) => update({ processedFolder: e.target.value })} />
                <FieldError id="sftp-processedFolder-error" message={errors.processedFolder} />
              </>
            ) : draft.afterImport === 'Delete' ? (
              <p className="schema-editor__banner schema-editor__banner--warning" role="note">The file is deleted from the SFTP server once Bold IDP accepts it.</p>
            ) : (
              <p className="muted">The file stays where it is. Bold IDP remembers it and imports it again only if it is replaced.</p>
            )}
            <label htmlFor="sftp-failed">Failed folder</label>
            <input id="sftp-failed" className="email-source-form__input sftp-form__fingerprint" value={draft.failedFolder} placeholder="Leave empty to keep failed files in place"
              aria-invalid={Boolean(errors.failedFolder)} aria-describedby={describedBy('failedFolder')} onChange={(e) => update({ failedFolder: e.target.value })} />
            <FieldError id="sftp-failedFolder-error" message={errors.failedFolder} />
            <p className="muted">Files that cannot be imported are moved here. Missing folders are created. Existing files are never overwritten.</p>
          </section>

          <section className="email-source-form__section" aria-labelledby="sftp-schedule">
            <h3 id="sftp-schedule">Schedule</h3>
            <label htmlFor="sftp-poll">Polling interval</label>
            <select id="sftp-poll" className="review-dialog__select" value={draft.pollIntervalMinutes} onChange={(e) => update({ pollIntervalMinutes: Number(e.target.value) })}>
              {SFTP_POLL_OPTIONS.map((n) => <option key={n} value={n}>{sftpPollLabel(n)}</option>)}
            </select>
          </section>

        </div>

        <div aria-live="polite" style={{ padding: '0 20px' }}>
          {test ? (
            <div className={`schema-editor__banner ${test.succeeded ? 'schema-editor__banner--success' : 'schema-editor__banner--error'}`} role="status">
              <b>{test.succeeded ? 'Connection test passed.' : 'Connection test found problems.'}</b>
              <ul className="email-source-form__checks">
                {test.checks.map((c) => <li key={c.name}>{CHECK_MARK[c.status] ?? '•'} {c.name}{c.detail ? `: ${c.detail}` : ''}</li>)}
              </ul>
            </div>
          ) : null}
          {serverError ? <p className="schema-editor__banner schema-editor__banner--error" role="alert">{serverError}</p> : null}
        </div>

        <div className="review-dialog__actions">
          <button type="button" className="secondary-button" onClick={onClose}>Cancel</button>
          <button type="button" className="secondary-button" onClick={() => { void runTest(); }} disabled={testing}>{testing ? 'Testing…' : 'Test connection'}</button>
          {editing ? (
            <button type="button" className="button primary" onClick={() => { void submit(false); }} disabled={save.isPending}>Save changes</button>
          ) : (
            <>
              <button type="button" className="secondary-button" onClick={() => { void submit(false); }} disabled={save.isPending}>Save</button>
              <button type="button" className="button primary" onClick={() => { void submit(true); }} disabled={save.isPending || !testPassedForCurrent}
                title={testPassedForCurrent ? undefined : 'Run Test connection first'}>Save &amp; start</button>
            </>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
