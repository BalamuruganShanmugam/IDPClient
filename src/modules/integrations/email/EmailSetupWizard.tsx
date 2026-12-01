import { useState } from 'react';
import {
  activateEmailSource,
  createEmailSource,
  EmailApiError,
  listEmailFolders,
  testEmailConnection,
  updateEmailSource,
} from './emailIntakeApi';
import {
  DEFAULT_GMAIL_LABELS,
  DOCUMENT_TYPE_OPTIONS,
  GMAIL_DELEGATION_PATH,
  GMAIL_SCOPE,
  isGmail,
  NEW_LABEL_PREFIX,
  parseList,
  providerTerms,
  switchProvider,
  POLL_OPTIONS,
  SUPPORTED_FILE_TYPES,
  validateAll,
  validateStep,
  type EmailSourceConfig,
  type EmailSourceRecord,
  type MailAfterImport,
  type MailProvider,
  type MailboxFolder,
  type MailboxTestResult,
  type WizardStep,
} from './emailSourceTypes';

interface EmailSetupWizardProps {
  config: EmailSourceConfig;
  onConfigChange: (config: EmailSourceConfig) => void;
  sourceName: string;
  onSourceNameChange: (name: string) => void;
  source: EmailSourceRecord | null;
  onSaved: (source: EmailSourceRecord) => void;
  onActivated: () => void;
}

const STEPS: { step: WizardStep; title: string; hint: string }[] = [
  { step: 1, title: 'Connect', hint: 'Provider and sign-in' },
  { step: 2, title: 'Folder and schedule', hint: 'What to read, how often' },
  { step: 3, title: 'Filters', hint: 'Senders, subjects, files' },
  { step: 4, title: 'After import', hint: 'Email handling' },
  { step: 5, title: 'Review and test', hint: 'Check, then turn on' },
];

function CopyButton({ text, label }: { text: string; label: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className="email-copy"
      aria-label={`Copy ${label}`}
      onClick={() => {
        void navigator.clipboard?.writeText(text).catch(() => undefined);
        setCopied(true);
        window.setTimeout(() => setCopied(false), 1500);
      }}
    >
      {copied ? 'Copied' : 'Copy'}
    </button>
  );
}

function describeError(error: unknown): string[] {
  if (error instanceof EmailApiError) return [error.message, ...error.details];
  if (error instanceof Error) return [error.message];
  return ['Something went wrong.'];
}

export function EmailSetupWizard({
  config,
  onConfigChange,
  sourceName,
  onSourceNameChange,
  source,
  onSaved,
  onActivated,
}: EmailSetupWizardProps) {
  const [step, setStep] = useState<WizardStep>(1);
  const [errors, setErrors] = useState<string[]>([]);
  const [folders, setFolders] = useState<MailboxFolder[]>([]);
  const [busy, setBusy] = useState<'' | 'folders' | 'test' | 'save' | 'activate'>('');
  const [testResult, setTestResult] = useState<MailboxTestResult | null>(null);
  const [notice, setNotice] = useState('');

  const update = (patch: Partial<EmailSourceConfig>) => {
    setTestResult(null);
    setNotice('');
    onConfigChange({ ...config, ...patch });
  };

  const gmail = isGmail(config);
  const terms = providerTerms(config);
  const inbox: MailboxFolder = { id: '', displayName: terms.inbox, path: terms.inbox, unreadCount: 0, totalCount: 0 };
  const folderOptions = folders.length > 0 ? folders : [inbox];
  const folderName = (id: string) =>
    id.startsWith(NEW_LABEL_PREFIX) ? id.slice(NEW_LABEL_PREFIX.length) : folderOptions.find((folder) => folder.id === id)?.path ?? '';

  // Gmail labels that do not exist yet can be created on the first run.
  const labelsToCreate = (name: string) =>
    gmail && !folders.some((folder) => folder.path.toLowerCase() === name.toLowerCase())
      ? [{ id: NEW_LABEL_PREFIX + name, path: `${name} (will be created)` }]
      : [];
  const importedOptions = [...labelsToCreate(DEFAULT_GMAIL_LABELS.imported), ...folders.map((f) => ({ id: f.id, path: f.path }))];
  const failedOptions = [...labelsToCreate(DEFAULT_GMAIL_LABELS.failed), ...folders.map((f) => ({ id: f.id, path: f.path }))];

  const chooseProvider = (provider: MailProvider) => {
    if (provider === config.provider) return;
    setFolders([]);
    setErrors([]);
    setTestResult(null);
    setNotice('');
    onConfigChange(switchProvider(config, provider));
  };

  const loadFolders = async () => {
    setBusy('folders');
    try {
      const result = await listEmailFolders(config);
      setFolders(result);
      return true;
    } catch (error) {
      setErrors(['Could not read the mailbox folders.', ...describeError(error).slice(0, 3), 'Check the sign-in details, or run Test connection on the last step for details.']);
      return false;
    } finally {
      setBusy('');
    }
  };

  const goTo = async (target: WizardStep) => {
    if (target > step) {
      for (let s = step; s < target; s += 1) {
        const stepErrors = validateStep(s as WizardStep, config, sourceName);
        if (stepErrors.length > 0) {
          setStep(s as WizardStep);
          setErrors(stepErrors);
          return;
        }
      }
      if (step === 1 && folders.length === 0 && !(await loadFolders())) {
        return;
      }
    }
    setErrors([]);
    setStep(target);
  };

  const save = async (strict: boolean): Promise<EmailSourceRecord | null> => {
    // A draft only needs the sign-in details; turning on needs every step to be valid.
    const allErrors = strict ? validateAll(config, sourceName) : validateStep(1, config, sourceName);
    if (allErrors.length > 0) {
      setErrors(allErrors);
      return null;
    }
    setBusy('save');
    setErrors([]);
    try {
      const saved = source
        ? await updateEmailSource(source.id, source.version, config, sourceName)
        : await createEmailSource(config, sourceName);
      onSaved(saved);
      return saved;
    } catch (error) {
      setErrors(describeError(error));
      return null;
    } finally {
      setBusy('');
    }
  };

  const runTest = async () => {
    const connectErrors = validateStep(1, config, sourceName);
    if (connectErrors.length > 0) {
      setErrors(connectErrors);
      return;
    }
    setBusy('test');
    setErrors([]);
    try {
      setTestResult(await testEmailConnection(config));
    } catch (error) {
      setTestResult(null);
      setErrors(describeError(error));
    } finally {
      setBusy('');
    }
  };

  const saveDraft = async () => {
    if (await save(false)) {
      setNotice(source?.isEnabled ? 'Saved. Changes apply on the next check.' : 'Saved. The inbox stays off until you turn it on.');
    }
  };

  const turnOn = async () => {
    const saved = await save(true);
    if (!saved) return;
    setBusy('activate');
    try {
      await activateEmailSource(saved.id);
      onActivated();
    } catch (error) {
      setErrors(describeError(error));
    } finally {
      setBusy('');
    }
  };

  const toggleType = (type: string) => {
    const has = config.fileTypes.includes(type);
    update({ fileTypes: has ? config.fileTypes.filter((t) => t !== type) : [...config.fileTypes, type] });
  };

  return (
    <div className="email-wizard">
      <nav className="email-card" aria-label="Setup steps" style={{ padding: 0 }}>
        <ol className="email-steps">
          {STEPS.map((item) => (
            <li key={item.step}>
              <button type="button" aria-current={item.step === step ? 'step' : undefined} onClick={() => void goTo(item.step)}>
                <span className={`email-steps__num${item.step < step ? ' email-steps__num--done' : ''}`}>{item.step}</span>
                <span><b>{item.title}</b><small>{item.hint}</small></span>
              </button>
            </li>
          ))}
        </ol>
      </nav>

      <section className="email-card email-pane" aria-labelledby="email-step-title">
        {step === 1 && (
          <>
            <h2 id="email-step-title">Connect a mailbox</h2>
            <p className="email-pane__hint">Choose where the mail lives. Bold IDP only reads mail; it never sends.</p>
            <div className="email-providers" role="group" aria-label="Mail provider">
              <button type="button" className="email-provider" aria-pressed={!gmail} onClick={() => chooseProvider('Microsoft365')}>
                <b>Microsoft 365</b><small>Exchange Online via Microsoft Graph</small><br /><span className="email-tag">Available</span>
              </button>
              <button type="button" className="email-provider" aria-pressed={gmail} onClick={() => chooseProvider('GoogleWorkspace')}>
                <b>Google Workspace</b><small>Gmail API, service account</small><br /><span className="email-tag">New</span>
              </button>
              <button type="button" className="email-provider" aria-pressed="false" disabled>
                <b>Other (IMAP)</b><small>Any IMAP server</small><br /><span className="email-tag email-tag--grey">Coming later</span>
              </button>
              <button type="button" className="email-provider" aria-pressed="false" disabled>
                <b>Forwarding address</b><small>We give you an address</small><br /><span className="email-tag email-tag--grey">Coming later</span>
              </button>
            </div>
            <div className="email-grid">
              <label className="email-field">
                <span>Source name</span>
                <input type="text" value={sourceName} onChange={(e) => onSourceNameChange(e.target.value)} placeholder="AP invoices inbox" />
              </label>
              <label className="email-field">
                <span>Mailbox address</span>
                <input type="text" value={config.mailbox} onChange={(e) => update({ mailbox: e.target.value })} placeholder="invoices@contoso.com" />
                <em>
                  {gmail
                    ? 'A Google Workspace user mailbox. Personal @gmail.com accounts are not supported.'
                    : 'Shared mailboxes work. Limit access with an application access policy.'}
                </em>
              </label>
              {gmail ? (
                <label className="email-field">
                  <span>Service account key variable</span>
                  <input type="text" value={config.secretVariableName} onChange={(e) => update({ secretVariableName: e.target.value })} placeholder="GMAIL_SA_JSON" />
                  <em>Name of the server environment variable that holds the service account JSON key. Never paste the key here.</em>
                </label>
              ) : (
              <>
              <label className="email-field">
                <span>Directory (tenant) ID</span>
                <input type="text" value={config.directoryTenantId} onChange={(e) => update({ directoryTenantId: e.target.value })} placeholder="tenant GUID" />
                <em>Entra admin center → Overview.</em>
              </label>
              <label className="email-field">
                <span>Application (client) ID</span>
                <input type="text" value={config.clientId} onChange={(e) => update({ clientId: e.target.value })} placeholder="app registration GUID" />
                <em>Needs the Mail.ReadWrite application permission with admin consent.</em>
              </label>
              <label className="email-field">
                <span>Client secret variable</span>
                <input type="text" value={config.secretVariableName} onChange={(e) => update({ secretVariableName: e.target.value })} placeholder="EMAIL_M365_SECRET" />
                <em>Name of the server environment variable that holds the secret. Never paste the secret.</em>
              </label>
              </>
              )}
            </div>
            {gmail && (
              <details className="email-guide" open>
                <summary>Admin setup guide · Google Workspace super admin, once</summary>
                <ol>
                  <li>In <b>Google Cloud Console</b>, create or pick a project and enable the <b>Gmail API</b>.</li>
                  <li>Under <b>IAM &amp; Admin → Service accounts</b>, create a service account, e.g. <code>bold-idp-mail</code>. No roles needed.</li>
                  <li>Under <b>Keys</b>, add a <b>JSON key</b>. Store the whole JSON in a server environment variable, e.g. <code>GMAIL_SA_JSON</code>.</li>
                  <li>Copy the service account&apos;s <b>Client ID</b> (a long number). Test connection also shows it.</li>
                  <li>
                    In the <b>Google Admin console</b>, open <code>{GMAIL_DELEGATION_PATH}</code> <CopyButton text={GMAIL_DELEGATION_PATH} label="Admin console path" /> and
                    choose <b>Add new</b>. Paste the Client ID and the scope <code>{GMAIL_SCOPE}</code> <CopyButton text={GMAIL_SCOPE} label="scope" />, then <b>Authorize</b>.
                  </li>
                  <li>Optionally create the labels <code>{DEFAULT_GMAIL_LABELS.imported}</code> and <code>{DEFAULT_GMAIL_LABELS.failed}</code>; Bold IDP creates them if missing.</li>
                </ol>
              </details>
            )}
            <div className="email-note">
              {gmail ? (
                <>Your network team must allow outbound HTTPS from the API server to <b>gmail.googleapis.com</b> and <b>oauth2.googleapis.com</b>.</>
              ) : (
                <>Your network team must allow outbound HTTPS from the API server to <b>graph.microsoft.com</b> and <b>login.microsoftonline.com</b>.</>
              )}
            </div>
          </>
        )}

        {step === 2 && (
          <>
            <h2 id="email-step-title">Folder and schedule</h2>
            <p className="email-pane__hint">
              {gmail
                ? 'Gmail uses labels instead of folders. Use a label only Bold IDP reads, or the INBOX.'
                : 'Use a folder only Bold IDP reads, so people don\u2019t move mail while it\u2019s being imported.'}
            </p>
            <div className="email-grid">
              <label className="email-field">
                <span>{terms.folder} to read</span>
                <select value={config.folderId} onChange={(e) => update({ folderId: e.target.value, folderName: folderName(e.target.value) || terms.inbox })}>
                  {!folderOptions.some((f) => f.id === config.folderId) && <option value={config.folderId}>{config.folderName || terms.inbox}</option>}
                  {folderOptions.map((folder) => (
                    <option key={folder.id || 'inbox'} value={folder.id}>{folder.path}{folder.unreadCount ? ` (${folder.unreadCount} unread)` : ''}</option>
                  ))}
                </select>
                <em>
                  {busy === 'folders' ? 'Loading folders…' : (
                    <button type="button" className="email-btn" style={{ padding: '2px 8px', marginTop: 4 }} onClick={() => void loadFolders()}>Reload {gmail ? 'labels' : 'folders'}</button>
                  )}
                </em>
              </label>
              <label className="email-field">
                <span>Read</span>
                <select value={config.readMode} onChange={(e) => update({ readMode: e.target.value as EmailSourceConfig['readMode'] })}>
                  <option value="UnreadOnly">Unread emails only</option>
                  <option value="NotImported">All emails not yet imported</option>
                </select>
              </label>
              <label className="email-field">
                <span>Check for new mail every</span>
                <select value={config.pollMinutes} onChange={(e) => update({ pollMinutes: Number(e.target.value) })}>
                  {POLL_OPTIONS.map((minutes) => (
                    <option key={minutes} value={minutes}>{minutes === 60 ? '1 hour' : `${minutes} minute${minutes === 1 ? '' : 's'}`}</option>
                  ))}
                </select>
              </label>
              <label className="email-field">
                <span>Emails per check (max)</span>
                <input type="number" min={1} max={200} value={config.maxEmailsPerRun} onChange={(e) => update({ maxEmailsPerRun: Number(e.target.value) })} />
                <em>Oldest first. The rest wait for the next check.</em>
              </label>
              <label className="email-field">
                <span>Start from</span>
                <select value={config.startFrom} onChange={(e) => update({ startFrom: e.target.value as EmailSourceConfig['startFrom'] })}>
                  <option value="NewOnly">Emails that arrive after setup</option>
                  <option value="Last7Days">Last 7 days</option>
                  <option value="Last30Days">Last 30 days</option>
                </select>
                <em>Avoids importing a full backlog by accident.</em>
              </label>
            </div>
          </>
        )}

        {step === 3 && (
          <>
            <h2 id="email-step-title">Filters</h2>
            <p className="email-pane__hint">Only matching emails are imported. Leave a field empty to accept everything.</p>
            <div className="email-grid">
              <label className="email-field">
                <span>Allowed senders or domains</span>
                <textarea defaultValue={config.allowedSenders.join('\n')} onBlur={(e) => update({ allowedSenders: parseList(e.target.value) })} placeholder={'@supplier.com\nbilling@vendor.com'} />
                <em>One per line.</em>
              </label>
              <label className="email-field">
                <span>Blocked senders or domains</span>
                <textarea defaultValue={config.blockedSenders.join('\n')} onBlur={(e) => update({ blockedSenders: parseList(e.target.value) })} placeholder="noreply@newsletter.com" />
                <em>Blocked wins over allowed.</em>
              </label>
              <label className="email-field">
                <span>Subject contains (any)</span>
                <input type="text" defaultValue={config.subjectKeywords.join(', ')} onBlur={(e) => update({ subjectKeywords: parseList(e.target.value) })} placeholder="invoice, bill, PO" />
                <em>Comma-separated, not case-sensitive.</em>
              </label>
              <label className="email-field">
                <span>Max file size</span>
                <select value={config.maxFileSizeMb} onChange={(e) => update({ maxFileSizeMb: Number(e.target.value) })}>
                  {[10, 25, 50, 100].map((mb) => <option key={mb} value={mb}>{mb} MB</option>)}
                </select>
              </label>
            </div>
            <div className="email-section">
              <span style={{ display: 'block', fontWeight: 500, marginBottom: 8 }} id="email-file-types">File types to import</span>
              <div className="email-chips" role="group" aria-labelledby="email-file-types">
                {SUPPORTED_FILE_TYPES.map((type) => (
                  <button key={type} type="button" className="email-chip" aria-pressed={config.fileTypes.includes(type)} onClick={() => toggleType(type)}>
                    {type.toUpperCase()}
                  </button>
                ))}
              </div>
              <label className="email-check">
                <input
                  type="checkbox"
                  checked={config.skipInlineImagesUnderKb > 0}
                  onChange={(e) => update({ skipInlineImagesUnderKb: e.target.checked ? 20 : 0 })}
                />
                Skip inline images smaller than 20 KB (logos, signatures)
              </label>
            </div>
          </>
        )}

        {step === 4 && (
          <>
            <h2 id="email-step-title">After import</h2>
            <p className="email-pane__hint">What happens to the email, and how its documents are processed.</p>
            <div className="email-radio" role="radiogroup" aria-label="After import">
              {([
                ['MarkReadAndMove', gmail ? 'Mark as read and label it (removes it from the label being read)' : 'Mark as read and move to a folder', 'Recommended. Keeps the mailbox clean and easy to audit.'],
                ['MarkRead', 'Mark as read only', ''],
                ['Delete', gmail ? 'Move to Trash' : 'Delete the email', gmail ? 'Gmail keeps it in Trash for 30 days.' : 'Moves it to Deleted Items.'],
              ] as [MailAfterImport, string, string][]).map(([value, label, hint]) => (
                <label key={value}>
                  <input type="radio" name="afterImport" checked={config.afterImport === value} onChange={() => update({ afterImport: value })} />
                  <span>{label}{hint && <small>{hint}</small>}</span>
                </label>
              ))}
            </div>
            <div className="email-grid" style={{ marginTop: 14 }}>
              <label className="email-field">
                <span>{gmail ? 'Label imported emails' : 'Move imported emails to'}</span>
                <select
                  value={config.importedFolderId}
                  disabled={config.afterImport !== 'MarkReadAndMove'}
                  onChange={(e) => update({ importedFolderId: e.target.value, importedFolderName: folderName(e.target.value) })}
                >
                  <option value="">Choose a {terms.folderLower}…</option>
                  {importedOptions.map((folder) => <option key={folder.id} value={folder.id}>{folder.path}</option>)}
                </select>
                <em>{gmail ? 'Missing labels are created on the first run.' : 'Create a folder such as “Bold IDP / Imported” in Outlook first.'}</em>
              </label>
              <label className="email-field">
                <span>{gmail ? 'Label failed emails' : 'Move failed emails to'}</span>
                <select value={config.failedFolderId} onChange={(e) => update({ failedFolderId: e.target.value, failedFolderName: folderName(e.target.value) })}>
                  <option value="">Leave them where they are</option>
                  {failedOptions.map((folder) => <option key={folder.id} value={folder.id}>{folder.path}</option>)}
                </select>
                <em>Emails with no attachment that could be imported.</em>
              </label>
              <label className="email-field">
                <span>Document type</span>
                <select value={config.documentType} onChange={(e) => update({ documentType: e.target.value })}>
                  {DOCUMENT_TYPE_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                </select>
              </label>
            </div>
            {folders.length === 0 && (
              <div className="email-note">{terms.folder}s are not loaded yet. Go back to step 2 and choose “Reload {terms.folderLower}s”.</div>
            )}
          </>
        )}

        {step === 5 && (
          <>
            <h2 id="email-step-title">Review and test</h2>
            <p className="email-pane__hint">Test reads the {terms.folderLower} without importing anything.</p>
            <dl className="email-summary">
              <dt>Source</dt><dd>{sourceName || '—'}</dd>
              <dt>Mailbox</dt><dd>{terms.providerName} · {config.mailbox || '—'}{gmail && config.secretVariableName ? ` · key in ${config.secretVariableName}` : ''}</dd>
              <dt>{terms.folder}</dt>
              <dd>{config.folderName || terms.inbox} · {config.readMode === 'UnreadOnly' ? 'unread only' : 'all not yet imported'} · every {config.pollMinutes} min · {config.maxEmailsPerRun} per check</dd>
              <dt>Filters</dt>
              <dd>
                {config.fileTypes.map((t) => t.toUpperCase()).join(', ') || 'none'} · up to {config.maxFileSizeMb} MB
                {config.allowedSenders.length > 0 && ` · from ${config.allowedSenders.join(', ')}`}
                {config.blockedSenders.length > 0 && ` · blocking ${config.blockedSenders.join(', ')}`}
                {config.subjectKeywords.length > 0 && ` · subject has ${config.subjectKeywords.join(' / ')}`}
              </dd>
              <dt>After import</dt>
              <dd>
                {config.afterImport === 'MarkReadAndMove' &&
                  (gmail
                    ? `Remove UNREAD and ${config.folderName || 'INBOX'}, add ${config.importedFolderName || 'the chosen label'}`
                    : `Mark read, move to ${config.importedFolderName || 'the chosen folder'}`)}
                {config.afterImport === 'MarkRead' && 'Mark read'}
                {config.afterImport === 'Delete' && (gmail ? 'Move to Trash' : 'Delete the email')}
                {config.failedFolderId ? ` · failures ${gmail ? 'get' : 'to'} ${config.failedFolderName}` : ''}
              </dd>
              <dt>Documents</dt>
              <dd>{DOCUMENT_TYPE_OPTIONS.find((o) => o.value === config.documentType)?.label ?? config.documentType} · one document per attachment</dd>
            </dl>
            <button type="button" className="email-btn" style={{ marginTop: 16 }} onClick={() => void runTest()} disabled={busy !== ''}>
              {busy === 'test' ? 'Testing…' : 'Test connection'}
            </button>
            {testResult && (
              <div className="email-test" aria-live="polite">
                <strong className={testResult.success ? 'email-test__pass' : 'email-test__fail'}>{testResult.message}</strong>
                {testResult.checks.map((check) => (
                  <div key={check.name} className="email-test__row">
                    <span className={check.passed ? 'email-test__pass' : 'email-test__fail'} aria-hidden="true">{check.passed ? '✓' : '✗'}</span>
                    <span><b>{check.name}</b> — {check.detail}</span>
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        {errors.length > 0 && (
          <div className="email-error" role="alert">
            <strong>{errors.length === 1 ? errors[0] : 'Please fix the following:'}</strong>
            {errors.length > 1 && <ul>{errors.map((error) => <li key={error}>{error}</li>)}</ul>}
          </div>
        )}
        {notice && <div className="email-ok" role="status">{notice}</div>}

        <div className="email-foot">
          <button type="button" className="email-btn" style={{ visibility: step === 1 ? 'hidden' : 'visible' }} onClick={() => void goTo((step - 1) as WizardStep)}>
            Back
          </button>
          <div className="email-foot__right">
            <button type="button" className="email-btn" onClick={() => void saveDraft()} disabled={busy !== ''}>
              {busy === 'save' ? 'Saving…' : 'Save as draft'}
            </button>
            {step < 5 ? (
              <button type="button" className="email-btn email-btn--primary" onClick={() => void goTo((step + 1) as WizardStep)} disabled={busy !== ''}>
                {busy === 'folders' ? 'Connecting…' : 'Next'}
              </button>
            ) : (
              <button type="button" className="email-btn email-btn--primary" onClick={() => void turnOn()} disabled={busy !== ''}>
                {busy === 'activate' ? 'Turning on…' : source?.isEnabled ? 'Save and keep on' : 'Turn on'}
              </button>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
