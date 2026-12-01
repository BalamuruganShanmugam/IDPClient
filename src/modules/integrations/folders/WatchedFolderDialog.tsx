import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ApiError } from '@/services/apiClient';
import {
  FILE_TYPES, POLL_OPTIONS, RETRY_OPTIONS, SETTLE_OPTIONS, folderLeaf, newFolderDraft, pollLabel, settleLabel, validateFolderDraft,
  type FolderAfterImport, type FolderFileType, type FolderSourceDraft,
} from './watchedFolderRules';
import { draftFromFolderSource, testFolderSource, type FolderSourceDto, type FolderTestResult } from './watchedFoldersApi';
import { useBrowseFolders, useFolderIntakeSettings, useSaveFolderSource } from './useWatchedFolders';

const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';

function FieldError({ id, message }: { id: string; message?: string }) {
  return message ? <p id={id} className="review-dialog__error" role="alert">{message}</p> : null;
}

/** Folder picker over the server's allowed roots. Lists folders only; never files. */
function FolderBrowser({ start, onPick }: { start: string; onPick: (path: string) => void }) {
  const [path, setPath] = useState(start);
  const browse = useBrowseFolders(path, true);
  return (
    <div className="watched-folder-browse" aria-label="Folders on the server">
      <div className="watched-folder-browse__bar">
        <code>{browse.data?.path ?? 'Allowed folders'}</code>
        {browse.data?.path ? (
          <button type="button" className="secondary-button" onClick={() => setPath(browse.data?.parent ?? '')}>Up</button>
        ) : null}
        {browse.data?.path ? (
          <button type="button" className="button primary" onClick={() => onPick(browse.data?.path ?? '')}>Use this folder</button>
        ) : null}
      </div>
      {browse.isError ? (
        <p className="review-dialog__error" role="alert">{browse.error instanceof Error ? browse.error.message : 'Folders could not be listed.'}</p>
      ) : browse.isPending ? (
        <p className="muted">Loading folders…</p>
      ) : browse.data.folders.length === 0 ? (
        <p className="muted">No subfolders.</p>
      ) : (
        <ul>
          {browse.data.folders.map((f) => (
            <li key={f}><button type="button" onClick={() => setPath(f)}>{folderLeaf(f) || f}</button></li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Add or edit a watched folder (S-009D client §2). `source` null means add. */
export function WatchedFolderDialog({ open, source, onClose }: { open: boolean; source: FolderSourceDto | null; onClose: () => void }) {
  const [draft, setDraft] = useState<FolderSourceDraft>(() => (source ? draftFromFolderSource(source) : newFolderDraft()));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [test, setTest] = useState<FolderTestResult | null>(null);
  const [testing, setTesting] = useState(false);
  const [browsing, setBrowsing] = useState(false);
  const panel = useRef<HTMLDivElement | null>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const save = useSaveFolderSource();
  const settings = useFolderIntakeSettings();

  useEffect(() => {
    if (!open) return;
    setDraft(source ? draftFromFolderSource(source) : newFolderDraft());
    setErrors({});
    setServerError(null);
    setTest(null);
    setBrowsing(false);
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
  const roots = settings.data?.allowedRoots ?? [];
  const update = (patch: Partial<FolderSourceDraft>) => { setDraft((d) => ({ ...d, ...patch })); setTest(null); };
  const toggleType = (type: FolderFileType, checked: boolean) =>
    update({ fileTypes: checked ? FILE_TYPES.filter((t) => t === type || draft.fileTypes.includes(t)) : draft.fileTypes.filter((t) => t !== type) });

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

  async function runTest() {
    setTesting(true);
    try {
      setTest(await testFolderSource(draft));
    } catch (error) {
      setTest({ succeeded: false, checks: [{ name: 'Folder', passed: false, detail: error instanceof Error ? error.message : 'Test failed.' }] });
    } finally {
      setTesting(false);
    }
  }

  async function submit() {
    const found = validateFolderDraft(draft);
    setErrors(found);
    setServerError(null);
    if (Object.keys(found).length > 0) return;
    try {
      await save.mutateAsync({ id: source?.id, draft });
      closeRef.current();
    } catch (error) {
      if (error instanceof ApiError && error.fieldErrors.length) {
        setErrors(Object.fromEntries(error.fieldErrors.map((e) => [e.field, e.message])));
      }
      setServerError(error instanceof Error ? error.message : 'The folder could not be saved.');
    }
  }

  const describedBy = (field: string) => (errors[field] ? `wf-${field}-error` : undefined);

  return createPortal(
    <div className="review-dialog__overlay" onKeyDown={onKeyDown}>
      <div ref={panel} className="review-dialog email-source-dialog" role="dialog" aria-modal="true" aria-labelledby="wf-title" tabIndex={-1}>
        <header className="review-dialog__header">
          <h2 id="wf-title" className="review-dialog__title">{editing ? 'Edit watched folder' : 'Add watched folder'}</h2>
          <button type="button" className="review-dialog__close" aria-label="Close" onClick={onClose}>×</button>
        </header>

        <div className="review-dialog__body email-source-form">
          {settings.isError ? (
            <p className="schema-editor__banner schema-editor__banner--error" role="alert">Watched folder settings could not be loaded. Close and try again.</p>
          ) : settings.data && !settings.data.enabled ? (
            <p className="schema-editor__banner schema-editor__banner--warning" role="note">
              Watched folders are not configured on the server. Ask your administrator to set <code>FolderIntake:AllowedRoots</code>.
            </p>
          ) : null}

          <label htmlFor="wf-name">Name *</label>
          <input id="wf-name" className="email-source-form__input" maxLength={100} value={draft.name} placeholder="For example, Scanner inbox"
            aria-invalid={Boolean(errors.name)} aria-describedby={describedBy('name')} onChange={(e) => update({ name: e.target.value })} />
          <FieldError id="wf-name-error" message={errors.name} />

          <section className="email-source-form__section" aria-labelledby="wf-folder">
            <h3 id="wf-folder">Folder</h3>
                        {roots.length > 0 ? (
              <div style={{ marginBottom: '8px' }}>
                <span className="muted" style={{ display: 'block', marginBottom: '4px' }}>Available drives & roots:</span>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                  {roots.map((r) => (
                    <button key={r} type="button" className="secondary-button" style={{ padding: '2px 8px', fontSize: '12px' }}
                      onClick={() => update({ path: r, name: draft.name || folderLeaf(r) || r })}>
                      {r}
                    </button>
                  ))}
                </div>
              </div>
            ) : null}
            <label htmlFor="wf-path">Folder on the Bold IDP server *</label>
            <div className="email-source-form__row">
<input id="wf-path" className="email-source-form__input" value={draft.path} placeholder={roots[0] ? `${roots[0]}` : 'C:\\'}
                 aria-invalid={Boolean(errors.path)} aria-describedby={describedBy('path')} onChange={(e) => update({ path: e.target.value })} />
              <button type="button" className="secondary-button" disabled={!settings.data?.enabled} aria-expanded={browsing} onClick={() => setBrowsing((b) => !b)}>
                {browsing ? 'Close' : 'Browse…'}
              </button>
            </div>
            <FieldError id="wf-path-error" message={errors.path} />
            {browsing ? (
              <FolderBrowser start={draft.path.trim()} onPick={(path) => { update({ path, name: draft.name || folderLeaf(path) || path }); setBrowsing(false); }} />
             ) : null}
            <p className="muted">
              Select an entire drive above, or enter a specific subfolder path.
              The server account needs Modify rights on it.
            </p>
            <label className="email-source-form__check">
              <input type="checkbox" checked={draft.includeSubfolders} onChange={(e) => update({ includeSubfolders: e.target.checked })} /> Include subfolders
            </label>
          </section>

          <section className="email-source-form__section" aria-labelledby="wf-import">
            <h3 id="wf-import">What to import</h3>
            <fieldset className="watched-folder-form__types" aria-describedby={describedBy('fileTypes')}>
              <legend>File types *</legend>
              {FILE_TYPES.map((t) => (
                <label key={t}><input type="checkbox" checked={draft.fileTypes.includes(t)} onChange={(e) => toggleType(t, e.target.checked)} /> {t}</label>
              ))}
            </fieldset>
            <FieldError id="wf-fileTypes-error" message={errors.fileTypes} />
            <p className="muted">Other files are left in the folder and shown once under Activity. Up to {settings.data?.maxFileSizeMb ?? 100} MB per file.</p>
            <label htmlFor="wf-pattern">File name pattern</label>
            <input id="wf-pattern" className="email-source-form__input" value={draft.namePattern} placeholder="INV_*.pdf"
              aria-invalid={Boolean(errors.namePattern)} aria-describedby={describedBy('namePattern')} onChange={(e) => update({ namePattern: e.target.value })} />
            <FieldError id="wf-namePattern-error" message={errors.namePattern} />
            <p className="muted">* is any text, ? is one character. Not case-sensitive. Empty imports every selected type.</p>
            <label htmlFor="wf-settle">Wait until a file has not changed for</label>
            <select id="wf-settle" className="review-dialog__select" value={draft.settleSeconds} onChange={(e) => update({ settleSeconds: Number(e.target.value) })}>
              {SETTLE_OPTIONS.map((n) => <option key={n} value={n}>{settleLabel(n)}</option>)}
            </select>
            <p className="muted">So scanners and copies finish writing before the file is read.</p>
          </section>

          <section className="email-source-form__section" aria-labelledby="wf-after">
            <h3 id="wf-after">After import</h3>
            <label htmlFor="wf-action">Then</label>
            <select id="wf-action" className="review-dialog__select" value={draft.afterImport} onChange={(e) => update({ afterImport: e.target.value as FolderAfterImport })}>
              <option value="Move">Move the file to a subfolder</option>
              <option value="Delete">Delete the file</option>
            </select>
            {draft.afterImport === 'Move' ? (
              <>
                <label htmlFor="wf-processed">Subfolder for imported files *</label>
                <input id="wf-processed" className="email-source-form__input" value={draft.processedFolder} aria-invalid={Boolean(errors.processedFolder)}
                  aria-describedby={describedBy('processedFolder')} onChange={(e) => update({ processedFolder: e.target.value })} />
                <FieldError id="wf-processedFolder-error" message={errors.processedFolder} />
              </>
            ) : (
              <p className="schema-editor__banner schema-editor__banner--warning" role="note">The original file is deleted after it is imported. Keep a copy elsewhere if you need one.</p>
            )}
            <label htmlFor="wf-failed">Subfolder for files that fail *</label>
            <input id="wf-failed" className="email-source-form__input" value={draft.failedFolder} aria-invalid={Boolean(errors.failedFolder)}
              aria-describedby={describedBy('failedFolder')} onChange={(e) => update({ failedFolder: e.target.value })} />
            <FieldError id="wf-failedFolder-error" message={errors.failedFolder} />
            <p className="muted">Both subfolders are created inside the watched folder and are never scanned.</p>
            <label htmlFor="wf-retry">Retry a failed file</label>
            <select id="wf-retry" className="review-dialog__select" value={draft.maxRetries} onChange={(e) => update({ maxRetries: Number(e.target.value) })}>
              {RETRY_OPTIONS.map((n) => <option key={n} value={n}>{n} time{n > 1 ? 's' : ''}</option>)}
            </select>
          </section>

          <section className="email-source-form__section" aria-labelledby="wf-schedule">
            <h3 id="wf-schedule">Schedule</h3>
            <label htmlFor="wf-poll">Check the folder every</label>
            <select id="wf-poll" className="review-dialog__select" value={draft.pollIntervalMinutes} onChange={(e) => update({ pollIntervalMinutes: Number(e.target.value) })}>
              {POLL_OPTIONS.map((n) => <option key={n} value={n}>{pollLabel(n)}</option>)}
            </select>
            {editing ? null : (
              <label className="email-source-form__check"><input type="checkbox" checked={draft.enabled} onChange={(e) => update({ enabled: e.target.checked })} /> Start importing after saving</label>
            )}
          </section>

          <div aria-live="polite">
            {test ? (
              <div className={`schema-editor__banner ${test.succeeded ? 'schema-editor__banner--success' : 'schema-editor__banner--error'}`} role="status">
                <b>{test.succeeded ? 'Folder is ready.' : 'Folder test found problems.'}</b>
                <ul className="email-source-form__checks">
                  {test.checks.map((c) => <li key={c.name}>{c.passed ? '✓' : '✗'} {c.name}{c.detail ? `: ${c.detail}` : ''}</li>)}
                </ul>
              </div>
            ) : null}
            {serverError ? <p className="schema-editor__banner schema-editor__banner--error" role="alert">{serverError}</p> : null}
          </div>
        </div>

        <div className="review-dialog__actions">
          <button type="button" className="secondary-button" onClick={onClose}>Cancel</button>
          <button type="button" className="secondary-button" onClick={() => { void runTest(); }} disabled={testing || !draft.path.trim()}>{testing ? 'Testing…' : 'Test folder'}</button>
          <button type="button" className="button primary" onClick={() => { void submit(); }} disabled={save.isPending}>{editing ? 'Save changes' : 'Save and start'}</button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
