import { useCallback, useEffect, useState } from 'react';
import { DatabaseMapping } from './DatabaseMapping';
import { FieldMapping } from './FieldMapping';
import { usePreviewDocument } from './usePreviewDocument';
import { useSchemaOptions } from '../hooks/useSchemaOptions';
import { useEnvironmentVariables } from '../environment/useEnvironmentVariables';
import { inspectTables, listTables, sendSampleToDestination, testUnsavedDestination } from './destinationsApi';
import { KIND_TO_API, SAMPLE_FIELDS, defaultsFor, mappingView, readChildTables, readColumnMap, readExcluded, readMappings, setChildTable, setMappingKey, sampleFileName, validate, type DestinationKind } from './destinationConfig';
import {
  addManage, changesToSave, columnConflicts, normalizeDatabaseConfig, originalTableName, prepareDatabaseConfigForSave, resolveLegacyCreate, tableState, withPending,
  type DatabaseInspection, type DatabaseSchemaChange, type DatabaseTableSummary,
} from './databaseTables';
import { applyFieldMapping, fieldRulesFor, renderPayload, samplePayloadFromTree, setFieldRule, validateFieldRules, type FieldRule, type JsonObject } from './payloadMapping';

type StepId = 'connection' | 'format' | 'mapping' | 'preview' | 'dbMapping';
const STEPS: Record<DestinationKind, { id: StepId; label: string }[]> = {
  'REST API': [{ id: 'connection', label: '1. Connection & Format' }, { id: 'mapping', label: '2. Field Mapping' }, { id: 'preview', label: '3. Payload Preview' }],
  Database: [{ id: 'connection', label: '1. Connection' }, { id: 'dbMapping', label: '2. Field Mapping' }],
  SFTP: [{ id: 'connection', label: '1. Connection' }, { id: 'format', label: '2. File Format & Naming' }, { id: 'mapping', label: '3. Field Mapping' }, { id: 'preview', label: '4. File Preview' }],
};

interface Props {
  kind: DestinationKind;
  initialName?: string;
  initialConfig?: Record<string, string>;
  onCancel: () => void;
  /** Database: `changes` are structure changes the user confirmed (manage a table, renames), applied by the server on save. */
  onSave: (name: string, cfg: Record<string, string>, changes?: DatabaseSchemaChange[]) => Promise<void>;
}

export function DestinationWizard({ kind, initialName = '', initialConfig, onCancel, onSave }: Props) {
  const [name, setName] = useState(initialName);
  // Database settings from the older two-section editor are converted to the one-section form (see normalizeDatabaseConfig).
  const [cfg, setCfg] = useState<Record<string, string>>(() => {
    const start = { ...defaultsFor(kind), ...initialConfig };
    return kind === 'Database' ? normalizeDatabaseConfig(start) : start;
  });
  const [step, setStep] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [busy, setBusy] = useState(false);
  const [info, setInfo] = useState<string | null>(null);
  const [testResult, setTestResult] = useState<{ ok: boolean; text: string; detail: string } | null>(null);
  const [pending, setPending] = useState<DatabaseSchemaChange[]>([]);
  const [rawInspection, setRawInspection] = useState<{ schema: string; data: DatabaseInspection } | null>(null);
  const [inspecting, setInspecting] = useState(false);
  const [inspectError, setInspectError] = useState<string | null>(null);
  const [dbTables, setDbTables] = useState<DatabaseTableSummary[]>([]);
  const vars = useEnvironmentVariables().data ?? [];
  const [activeSchema, setActiveSchema] = useState('');
  const schemas = useSchemaOptions(activeSchema);
  const steps = STEPS[kind];
  const stepId = steps[step]?.id ?? 'connection';
  const schema = activeSchema || schemas.names[0] || '';
  const preview = usePreviewDocument(kind === 'Database' ? undefined : schema);
  const mcfg = kind === 'Database' && schema ? mappingView(cfg, schema) : cfg;
  const mset = (k: string, v: string) => { if (kind === 'Database' && schema) setCfg((c) => ({ ...c, schemaMappings: setMappingKey(c, schema, k, v) })); else set(k, v); };
  // Show-what-you-save: the first time a schema is opened, its default table settings are stored so delivery matches the screen.
  useEffect(() => {
    if (kind === 'Database' && schema && !readMappings(cfg)[schema]) setCfg((c) => ({ ...c, schemaMappings: setMappingKey(c, schema, 'table', mappingView(c, schema).table) }));
  }, [kind, schema, cfg]);
  const set = (k: string, v: string) => {
    setCfg((c) => ({ ...c, [k]: v }));
    // A changed connection setting makes the last test result stale.
    if (stepId === 'connection') setTestResult(null);
  };

  // Database: the state of this schema's tables (exists, managed by Bold IDP, columns), read under the names the database still has.
  const connectionReady = kind === 'Database' && !!cfg.server?.trim() && !!cfg.database?.trim();
  const childNames = kind === 'Database' ? Object.entries(readChildTables(mcfg)).map(([source, c]) => `${source}=${(c.table ?? '').trim()}`).join('|') : '';
  const inspectNow = useCallback(async () => {
    if (!connectionReady || !schema) return;
    const view = mappingView(cfg, schema);
    const children = Object.fromEntries(Object.entries(readChildTables(view)).map(([source, c]) => [source, { ...c, table: originalTableName(pending, (c.table ?? '').trim()) }]));
    const asStored = { ...readMappings(cfg)[schema], table: originalTableName(pending, (view.table ?? '').trim()), childTables: JSON.stringify(children) };
    setInspecting(true);
    try {
      const data = await inspectTables({ ...cfg, schemaMappings: JSON.stringify({ ...readMappings(cfg), [schema]: asStored }) }, schema);
      setRawInspection({ schema, data });
      setInspectError(null);
    } catch (e) {
      setRawInspection(null);
      setInspectError(e instanceof Error ? e.message : 'Could not read the table.');
    } finally {
      setInspecting(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [connectionReady, schema, cfg.server, cfg.database, cfg.schema, cfg.dbType, cfg.user, cfg.secret, cfg.authMode, cfg.trustServerCertificate, mcfg.table, childNames, pending]);
  // The tables of the database schema, for the table-name dropdowns: read when the mapping step opens.
  const loadTables = useCallback(async () => {
    if (!connectionReady) return;
    try { setDbTables(await listTables(cfg)); } catch { setDbTables([]); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [connectionReady, cfg.server, cfg.database, cfg.schema, cfg.dbType, cfg.user, cfg.secret, cfg.authMode, cfg.trustServerCertificate]);
  useEffect(() => {
    if (stepId === 'dbMapping') void loadTables();
  }, [stepId, loadTables]);
  useEffect(() => {
    if (stepId !== 'dbMapping' || !connectionReady || !(mcfg.table ?? '').trim()) return undefined;
    const timer = window.setTimeout(() => { void inspectNow(); }, 600);
    return () => window.clearTimeout(timer);
  }, [stepId, connectionReady, mcfg.table, inspectNow]);

  // The checked tables as they will be after the pending changes. A table whose name changed since the check is "not checked".
  let inspection: DatabaseInspection | null = null;
  if (kind === 'Database' && rawInspection && rawInspection.schema === schema) {
    const mainName = (mcfg.table ?? '').trim();
    const raw = rawInspection.data;
    const fresh = (rawName: string, shown: string) => rawName.toLowerCase() === originalTableName(pending, shown).toLowerCase();
    const children: DatabaseInspection['children'] = {};
    for (const [source, setting] of Object.entries(readChildTables(mcfg))) {
      const info = raw.children[source];
      const shown = (setting.table ?? '').trim();
      if (info && shown && fresh(info.table, shown)) children[source] = withPending(info, shown, pending);
    }
    inspection = fresh(raw.main.table, mainName)
      ? { main: withPending(raw.main, mainName, pending), children }
      : { main: null as unknown as DatabaseInspection['main'], children };
    if (!inspection.main) inspection = null;
  }

  // An older "Create tables automatically" mapping: once its tables are checked it becomes a one-section mapping, and its tables
  // that exist without the Bold IDP marker (made by that older setting) are handed to Bold IDP on save.
  useEffect(() => {
    if (kind !== 'Database' || !schema || !rawInspection || rawInspection.schema !== schema) return;
    const entry = readMappings(cfg)[schema];
    if (entry?.mode !== 'create') return;
    const { entry: next, manage } = resolveLegacyCreate(entry, rawInspection.data);
    setCfg((c) => ({ ...c, schemaMappings: JSON.stringify({ ...readMappings(c), [schema]: next }) }));
    if (manage.length > 0) setPending((p) => manage.reduce(addManage, p));
  }, [kind, schema, rawInspection, cfg]);

  // Remember which tables are someone else's: if one is gone later, exports stop instead of creating it.
  useEffect(() => {
    if (kind !== 'Database' || !schema || !inspection) return;
    const mainState = tableState(inspection.main);
    const wantMain = mainState === 'existing' ? 'true' : '';
    if ((mcfg.expectExisting ?? '') !== wantMain) mset('expectExisting', wantMain);
    let childTables = mcfg.childTables ?? '{}';
    for (const [source, info] of Object.entries(inspection.children)) {
      const want = tableState(info) === 'existing';
      const current = readChildTables({ childTables })[source];
      if (current && !!current.expectExisting !== want) childTables = setChildTable({ childTables }, source, { expectExisting: want || undefined });
    }
    if (childTables !== mcfg.childTables) mset('childTables', childTables);
  });

  // REST and SFTP: field mapping per document schema, and the payload the preview and the sample both use.
  const payloadKind = kind !== 'Database';
  const rules = payloadKind ? fieldRulesFor(cfg, schema) : {};
  const setRule = (path: string, patch: FieldRule) => setCfg((c) => ({ ...c, fieldMappings: setFieldRule(c, schema, path, patch) }));
  const basePayload: JsonObject = preview.payload
    ?? (schemas.tree.length > 0 ? samplePayloadFromTree(schemas.tree, preview.isSample ? SAMPLE_FIELDS : preview.fields) : { ...preview.fields });
  const previewText = renderPayload(cfg.format, applyFieldMapping(basePayload, rules), sampleFileName(cfg.namingPattern || '{docType}_{id}_{date:yyyyMMdd_HHmmss}.{ext}', 'Excel', preview.fields));
  // Database: two fields may not share one column (it would make the server name one of them "_2").
  const dbConflict = (() => {
    if (kind !== 'Database' || !schema || !schemas.ready) return null;
    const conflicts = columnConflicts(schemas.fields.map((f) => f.name), readColumnMap(mcfg), readExcluded(mcfg), tableState(inspection?.main));
    const first = Object.entries(conflicts)[0];
    return first ? `${schema}, ${first[0]}: ${first[1]}` : null;
  })();
  const mappingProblem = (payloadKind && schema && schemas.ready ? validateFieldRules(schema, schemas.tree, rules, cfg.format) : null) ?? dbConflict;

  const previewPicker = (
    <div className="f" style={{ maxWidth: 360, marginBottom: 8 }}>
      <label htmlFor="dw-preview-doc">Preview with</label>
      {preview.documents.length > 0 ? (
        <select id="dw-preview-doc" value={preview.documentId ?? ''} onChange={(e) => preview.setDocumentId(e.target.value)}>
          {preview.documents.map((d) => <option key={d.documentId} value={d.documentId}>{d.fileName}</option>)}
        </select>
      ) : <span id="dw-preview-doc">Sample data</span>}
      {preview.documents.length > 0 && preview.isSample && <span className="note">Loading…</span>}
    </div>
  );

  const goTo = (target: number) => { setError(null); setStep(target); };
  const missing = validate(kind, name, cfg) ?? mappingProblem;

  const save = async () => {
    const problem = validate(kind, name, cfg) ?? mappingProblem;
    if (problem) { setError(problem); return; }
    setSaving(true);
    try {
      if (kind === 'Database') await onSave(name.trim(), prepareDatabaseConfigForSave(cfg), changesToSave(pending));
      else await onSave(name.trim(), cfg);
    } catch (e) { setError(e instanceof Error ? e.message : 'Save failed.'); setSaving(false); }
  };

  const run = async (action: () => Promise<string>) => {
    const problem = validate(kind, name, cfg) ?? mappingProblem;
    if (problem) { setError(problem); return; }
    setError(null); setInfo(null); setBusy(true);
    try { setInfo(await action()); } catch (e) { setError(e instanceof Error ? e.message : 'The request failed.'); } finally { setBusy(false); }
  };
  const apiType = KIND_TO_API[kind].destinationType;
  const outcome = (r: { result: string; message?: string }) => {
    if (r.result !== 'Success') throw new Error(r.message ?? 'The check failed.');
    return r.message ?? 'Done.';
  };
  // The connection test reports next to its button, where the user is looking.
  const testNow = async () => {
    const problem = validate(kind, name, cfg);
    if (problem) { setTestResult({ ok: false, text: 'Not tested', detail: problem }); return; }
    setTestResult(null); setBusy(true);
    try {
      const r = await testUnsavedDestination(apiType, cfg);
      setTestResult(r.result === 'Success'
        ? { ok: true, text: 'Connected', detail: r.message ?? 'Connected.' }
        : { ok: false, text: 'Connection failed', detail: r.message ?? 'The check failed.' });
    } catch (e) {
      setTestResult({ ok: false, text: 'Connection failed', detail: e instanceof Error ? e.message : 'The request failed.' });
    } finally {
      setBusy(false);
    }
  };
  const sampleNow = () => run(async () => outcome(await (payloadKind
    ? sendSampleToDestination(apiType, cfg, { samplePayload: basePayload, schemaName: schema })
    : sendSampleToDestination(apiType, cfg))));

  const secretPicker = (id: string, label: string) => (
    <div className="f">
      <label htmlFor={id}>{label}</label>
      <select id={id} value={cfg.secret} onChange={(e) => set('secret', e.target.value)}>
        <option value="">Choose secret variable...</option>
        {vars.map((v) => <option key={v.id} value={`env:${v.name}`}>env:{v.name}{v.description ? ` (${v.description})` : ''}</option>)}
      </select>
      <span className="note">Secrets live in Environment variables and are referenced by name. Raw secrets are never saved here.</span>
    </div>
  );

  const [secretMode, setSecretMode] = useState<'manual' | 'env'>(() => (cfg.secret?.startsWith('env:') ? 'env' : 'manual'));

  const secretInput = (id: string, label: string, placeholder: string) => (
    <div className="f">
      <label htmlFor={id}>{label}</label>
      <div style={{ display: 'flex', gap: 12, marginBottom: 6 }}>
        <label className="tog">
          <input type="radio" name={`${id}-mode`} checked={secretMode === 'manual'} onChange={() => { setSecretMode('manual'); if (cfg.secret?.startsWith('env:')) set('secret', ''); }} />
          Type or paste
        </label>
        <label className="tog">
          <input type="radio" name={`${id}-mode`} checked={secretMode === 'env'} onChange={() => { setSecretMode('env'); if (!cfg.secret?.startsWith('env:')) set('secret', ''); }} />
          Saved secret
        </label>
      </div>
      {secretMode === 'env' ? (
        <select id={id} value={cfg.secret?.startsWith('env:') ? cfg.secret : ''} onChange={(e) => set('secret', e.target.value)}>
          <option value="">Choose secret variable...</option>
          {vars.map((v) => <option key={v.id} value={`env:${v.name}`}>env:{v.name}{v.description ? ` (${v.description})` : ''}</option>)}
        </select>
      ) : (
        <input id={id} type="password" autoComplete="new-password" value={cfg.secret ?? ''} placeholder={placeholder} onChange={(e) => set('secret', e.target.value)} />
      )}
    </div>
  );

  const field = (id: string, label: string, key: string, placeholder = '', mono = true, type: 'text' | 'number' = 'text') => (
    <div className="f">
      <label htmlFor={id}>{label}</label>
      <input id={id} type={type} className={mono ? 'mono' : undefined} value={cfg[key] ?? ''} placeholder={placeholder} onChange={(e) => set(key, e.target.value)} />
    </div>
  );

  const select = (id: string, label: string, key: string, options: string[]) => (
    <div className="f">
      <label htmlFor={id}>{label}</label>
      <select id={id} value={cfg[key]} onChange={(e) => set(key, e.target.value)}>{options.map((o) => <option key={o}>{o}</option>)}</select>
    </div>
  );

  const nameField = (
    <div className="grid c2" style={{ marginBottom: 12 }}>
      <div className="f">
        <label htmlFor="dw-name">Destination Name *</label>
        <input id="dw-name" type="text" value={name} onChange={(e) => setName(e.target.value)} />
      </div>
    </div>
  );

  const schemaPicker = (
    <div className="f" style={{ maxWidth: 360, marginBottom: 8 }}>
      <label htmlFor="dw-map-schema">Document Schema</label>
      <select id="dw-map-schema" value={schema} onChange={(e) => setActiveSchema(e.target.value)}>
        {schemas.names.length === 0 && <option value="">No schemas found</option>}
        {schemas.names.map((n) => <option key={n} value={n}>{n}</option>)}
      </select>
      <span className="note">Each document schema has its own mapping. They all use this one connection.</span>
    </div>
  );

  const sendButton = (label: string) => (
    <button type="button" className="btn pri sm" disabled={busy} onClick={() => { void sampleNow(); }}>{label}</button>
  );

  let body;
  if (stepId === 'connection') {
    body = (
      <>
        {nameField}
        {kind === 'REST API' && (
          <div className="card" style={{ background: 'var(--bg)' }}>
            <h3 style={{ fontSize: 13, margin: '0 0 10px' }}>HTTP Endpoint &amp; Format</h3>
            <div className="grid c2" style={{ marginBottom: 10 }}>
              {select('dw-format', 'Payload Format *', 'format', ['JSON', 'XML'])}
              {select('dw-method', 'HTTP Method', 'method', ['POST', 'PUT', 'PATCH'])}
            </div>
            <div style={{ marginBottom: 10 }}>{field('dw-url', 'Endpoint URL *', 'url', 'https://api.domain.com/v1/invoices')}</div>
            <div className="grid c2">
              {select('dw-restauth', 'Authentication Method', 'authType', ['Bearer Token', 'API Key (Header)', 'Basic Auth', 'OAuth 2.0 Client Credentials'])}
              {cfg.authType === 'Bearer Token' && secretInput('dw-token', 'Bearer Token *', 'Paste the access token')}
              {cfg.authType === 'API Key (Header)' && secretInput('dw-apikey', 'API Key * (sent as X-API-Key)', 'Paste the API key')}
              {cfg.authType === 'OAuth 2.0 Client Credentials' && secretInput('dw-clientsecret', 'Client Secret *', 'Paste the client secret')}
            </div>
            {cfg.authType === 'Basic Auth' && (
              <div className="grid c2" style={{ marginTop: 10 }}>
                <div className="f">
                  <label htmlFor="dw-basicuser">Username *</label>
                  <input id="dw-basicuser" type="text" autoComplete="off" value={cfg.basicUser ?? ''} onChange={(e) => { set('basicUser', e.target.value); set('secret', `${e.target.value}:${cfg.basicPass ?? ''}`); }} />
                </div>
                <div className="f">
                  <label htmlFor="dw-basicpass">Password *</label>
                  <div style={{ display: 'flex', gap: 12, marginBottom: 6 }}>
                    <label className="tog">
                      <input type="radio" name="dw-basicpass-mode" checked={secretMode === 'manual'} onChange={() => { setSecretMode('manual'); set('basicPass', ''); set('secret', `${cfg.basicUser ?? ''}:`); }} />
                      Type or paste
                    </label>
                    <label className="tog">
                      <input type="radio" name="dw-basicpass-mode" checked={secretMode === 'env'} onChange={() => { setSecretMode('env'); set('basicPass', ''); set('secret', ''); }} />
                      Saved secret
                    </label>
                  </div>
                  {secretMode === 'env' ? (
                    <select id="dw-basicpass" value={cfg.secret?.startsWith('env:') ? cfg.secret : ''} onChange={(e) => set('secret', e.target.value)}>
                      <option value="">Choose secret variable...</option>
                      {vars.map((v) => <option key={v.id} value={`env:${v.name}`}>env:{v.name}{v.description ? ` (${v.description})` : ''}</option>)}
                    </select>
                  ) : (
                    <input id="dw-basicpass" type="password" autoComplete="new-password" value={cfg.basicPass ?? ''} onChange={(e) => { set('basicPass', e.target.value); set('secret', `${cfg.basicUser ?? ''}:${e.target.value}`); }} />
                  )}
                </div>
              </div>
            )}
            {cfg.authType === 'OAuth 2.0 Client Credentials' && (
              <div className="grid c2" style={{ marginTop: 10 }}>
                {field('dw-tokenurl', 'Token URL *', 'tokenUrl', 'https://login.example.com/oauth/token')}
                {field('dw-clientid', 'Client ID *', 'clientId')}
              </div>
            )}
          </div>
        )}
        {kind === 'Database' && (
          <div className="card" style={{ background: 'var(--bg)' }}>
            <div className="f" style={{ marginBottom: 10 }}>
              <label htmlFor="dw-dbtype">Database type</label>
              <select id="dw-dbtype" value={cfg.dbType} onChange={(e) => setCfg((c) => ({ ...c, dbType: e.target.value, schema: e.target.value === 'PostgreSQL' ? 'public' : 'dbo' }))}>
                <option>SQL Server</option><option>PostgreSQL</option>
              </select>
            </div>
            <div className="grid c2" style={{ marginBottom: 10 }}>
              {field('dw-server', 'Server / Host URL *', 'server', cfg.dbType === 'PostgreSQL' ? 'pg-host.internal:5432' : 'tcp:sql-server.database.windows.net,1433')}
              {field('dw-database', 'Database Name *', 'database', 'FinanceDW')}
            </div>
            <div className="f" style={{ marginBottom: 10 }}>
              <label htmlFor="dw-dbschema">Database Schema (optional)</label>
              <input id="dw-dbschema" type="text" className="mono" value={cfg.schema ?? ''} placeholder={cfg.dbType === 'PostgreSQL' ? 'public' : 'dbo'} onChange={(e) => set('schema', e.target.value)} />
              <span className="note">{cfg.dbType === 'PostgreSQL' ? 'Use public unless your tables live in another schema.' : 'Leave blank to use dbo.'}</span>
            </div>
            {cfg.dbType !== 'PostgreSQL' && (
              <div className="f" style={{ marginBottom: 10 }}>
                <label htmlFor="dw-authmode">Authentication</label>
                <select id="dw-authmode" value={cfg.authMode ?? 'sql'} onChange={(e) => set('authMode', e.target.value)}>
                  <option value="sql">SQL Server Authentication</option>
                  <option value="windows">Windows Authentication</option>
                </select>
                {cfg.authMode === 'windows' && <span className="note">The server connects as the Windows account that runs the Bold IDP service, not as the signed-in user. That account needs access to the database.</span>}
              </div>
            )}
            {cfg.authMode === 'windows' && cfg.dbType !== 'PostgreSQL' ? null : (
              <div className="grid c2">
                {field('dw-user', 'Username', 'user', 'idp_writer')}
                {secretPicker('dw-secret', 'Secret / Password')}
              </div>
            )}
            {cfg.dbType !== 'PostgreSQL' && (
              <label className="tog" style={{ marginTop: 10 }}><input type="checkbox" checked={cfg.trustServerCertificate === 'true'} onChange={(e) => set('trustServerCertificate', e.target.checked ? 'true' : 'false')} /> Trust server certificate (use for self-signed certificates)</label>
            )}
          </div>
        )}
        {kind === 'SFTP' && (
          <div className="card" style={{ background: 'var(--bg)' }}>
            <h3 style={{ fontSize: 13, margin: '0 0 10px' }}>SFTP Server &amp; Authentication</h3>
            <div className="grid c3" style={{ marginBottom: 10 }}>
              <div style={{ gridColumn: 'span 2' }}>{field('dw-host', 'SFTP Host / Server *', 'host', 'sftp.partner.com')}</div>
              {field('dw-port', 'SSH Port', 'port', '22', true, 'number')}
            </div>
            <div className="grid c3" style={{ marginBottom: 10 }}>
              {select('dw-auth', 'Auth Method', 'authType', ['SSH Key', 'Password', 'SSH Key + Passphrase'])}
              {field('dw-sftpuser', 'SSH Username *', 'username', 'bold_transfer')}
              {cfg.authType === 'Password' ? (
                secretInput('dw-sftppass', 'Password *', 'Enter SFTP password')
              ) : (
                <div className="f">
                  <label htmlFor="dw-sftpkey">Private key file *</label>
                  <input id="dw-sftpkey" type="file" accept=".pem,.key,.ppk,*" onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    void file.text().then((text) => {
                      set('secret', text);
                      set('privateKeyFileName', file.name);
                    });
                  }} />
                  {cfg.privateKeyFileName ? <span className="note">Selected: {cfg.privateKeyFileName}</span> : null}
                </div>
              )}
            </div>
            {cfg.authType !== 'Password' && (
              <div className="f" style={{ marginBottom: 10 }}>
                <label htmlFor="dw-sftppassphrase">Key passphrase</label>
                <input id="dw-sftppassphrase" type="password" autoComplete="new-password" value={cfg.passphrase ?? ''} placeholder="Only if the key is encrypted" onChange={(e) => set('passphrase', e.target.value)} />
              </div>
            )}
            {field('dw-dir', 'Target Remote Directory *', 'destDir', '/outgoing/processed_invoices')}
            <span className="note" style={{ display: 'block', marginTop: 8 }}>Files are delivered automatically when a document is approved.</span>
          </div>
        )}
      </>
    );
  } else if (stepId === 'mapping') {
    body = (
      <>
        <div className="bar" style={{ marginBottom: 8 }}>
          <div>
            <h3 style={{ margin: 0, fontSize: 14 }}>Field Mapping</h3>
            <span className="note">Choose what is sent in the {cfg.format} {kind === 'SFTP' ? 'file' : 'payload'} and how each field is named.</span>
          </div>
        </div>
        {schemaPicker}
        {schemas.ready
          ? <FieldMapping tree={schemas.tree} rules={rules} format={cfg.format} onChange={setRule} />
          : <p className="note" role="status">Loading the fields of {schema || 'the schema'}…</p>}
      </>
    );
  } else if (stepId === 'preview' && kind === 'REST API') {
    body = (
      <>
        <div className="bar" style={{ marginBottom: 8 }}>
          <div>
            <h3 style={{ margin: 0, fontSize: 14 }}>Payload Preview</h3>
            <span className="note">Generated outbound {cfg.format} payload, after field mapping.</span>
          </div>
        </div>
        <div className="grid c2">{schemaPicker}</div>
        <div className="code-preview">{previewText}</div>
      </>
    );
  } else if (stepId === 'dbMapping') {
    body = (
      <>
        <div className="card" style={{ marginBottom: 12, background: 'var(--bg)' }}>
          <div className="grid c2">
            <div className="f"><label htmlFor="dw-docschema">Document Schema</label>
              <select id="dw-docschema" value={schema} onChange={(e) => setActiveSchema(e.target.value)}>
                {schemas.names.length === 0 && <option value="">No schemas found</option>}
                {schemas.names.map((n) => <option key={n} value={n}>{n}</option>)}
              </select>
              <span className="note">Each document schema has its own table. They all use this one connection.</span></div>
          </div>
          {schemas.ready ? (
            <DatabaseMapping key={schema} fields={schemas.fields} childSources={schemas.childSources} cfg={mcfg} set={mset}
              inspection={inspection} inspecting={inspecting} inspectError={connectionReady ? inspectError : null}
              onInspect={connectionReady ? () => { void inspectNow(); void loadTables(); } : undefined}
              pending={pending} onPending={setPending} tables={dbTables} />
          ) : <p className="note" role="status">Loading the fields of {schema || 'the schema'}…</p>}
        </div>
      </>
    );
  } else if (stepId === 'format') {
    body = (
      <>
        <div className="card" style={{ marginBottom: 14, background: 'var(--bg)' }}>
          <h3 style={{ fontSize: 13, margin: '0 0 10px' }}>File Format Export Selection</h3>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginBottom: 12 }}>
            {['JSON', 'XML', 'CSV', 'Excel'].map((f) => (
              <label key={f} className="card tog" style={{ padding: '10px 14px', cursor: 'pointer', background: 'var(--panel)', borderColor: f === cfg.format ? 'var(--accent)' : 'var(--line)' }}>
                <input type="radio" name="dw-sfmt" checked={f === cfg.format} onChange={() => set('format', f)} /> <b>{f}</b>
              </label>
            ))}
          </div>
          <span className="note">Choose the data file format.</span>
        </div>
        <div className="card" style={{ marginBottom: 14, background: 'var(--bg)' }}>
          <h3 style={{ fontSize: 13, margin: '0 0 10px' }}>File Naming Pattern</h3>
          {field('dw-pattern', 'File Naming Pattern Expression', 'namingPattern')}
          <div style={{ padding: '8px 12px', background: 'var(--panel2)', borderRadius: 8, fontSize: 12.5, marginTop: 10 }}>
            Evaluated Example: <b className="mono" style={{ color: 'var(--accent)' }}>{sampleFileName(cfg.namingPattern, cfg.format)}</b>
          </div>
        </div>
        <div className="card" style={{ background: 'var(--bg)' }}>
          <label className="tog">
            <input type="checkbox" checked={cfg.includeOriginalPdf === 'true'} onChange={(e) => set('includeOriginalPdf', String(e.target.checked))} />
            <b>Send the original PDF along with the data file</b>
          </label>
        </div>
      </>
    );
  } else {
    body = (
      <>
        <div className="bar" style={{ marginBottom: 8 }}>
          <div>
            <h3 style={{ margin: 0, fontSize: 14 }}>SFTP File Preview</h3>
            <span className="note">Target remote file: <b className="mono" style={{ color: 'var(--accent)' }}>{cfg.destDir}/{sampleFileName(cfg.namingPattern, cfg.format, preview.fields)}</b></span>
            {cfg.includeOriginalPdf === 'true' && <><br /><span className="note">Companion file: <span className="mono">{sampleFileName(cfg.namingPattern, 'JSON', preview.fields).replace(/\.json$/, '.pdf')}</span></span></>}
            <br /><span className="note">Trigger: Files are sent automatically when a document is approved.</span>
          </div>
        </div>
        <div className="grid c2">{schemaPicker}</div>
        <div className="code-preview">{previewText}</div>
      </>
    );
  }

  return (
    <div className="ov">
      <div className="dlg lg" role="dialog" aria-modal="true" aria-labelledby="dw-title">
        <div style={{ position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
          <h2 id="dw-title" style={{ margin: 0 }}>{initialName ? 'Edit' : 'Add'} {kind} destination</h2>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <button type="button" className="btn sm" disabled={busy} onClick={() => { void testNow(); }}>{busy && !testResult ? 'Testing…' : 'Test Connection'}</button>
            <button type="button" className="ibtn" aria-label="Close" onClick={onCancel} style={{ width: 30, height: 30 }}>✕</button>
          </div>
          {/* Floats under the button, over the content, so nothing below moves when the result appears. */}
          {testResult ? (
            <div role="status" aria-label="Connection test result" className="card"
              style={{ position: 'absolute', top: '100%', right: 0, zIndex: 5, marginTop: 4, padding: '8px 10px', maxWidth: 520, display: 'flex', alignItems: 'flex-start', gap: 8, boxShadow: '0 6px 18px rgba(0,0,0,.12)' }}>
              <span className="note" style={{ margin: 0 }}>
                <span className={`pill ${testResult.ok ? 'p-ok' : 'p-bad'}`}>{testResult.text}</span> {testResult.detail}
              </span>
              <button type="button" className="ibtn" aria-label="Dismiss connection test result" onClick={() => setTestResult(null)} style={{ width: 22, height: 22, flex: 'none' }}>✕</button>
            </div>
          ) : null}
        </div>
        <div className="dest-tabs" role="tablist" aria-label="Destination steps">
          {steps.map((item, i) => <button key={item.id} type="button" role="tab" aria-selected={i === step} onClick={() => goTo(i)}>{item.label}</button>)}
        </div>
        <div style={{ minHeight: 320 }}>{body}</div>
        {info ? <div className="card" style={{ background: 'var(--ok-soft)', borderColor: 'var(--ok)', padding: 10 }} role="status"><span className="pill p-ok">Done</span> {info}</div> : null}
        {missing && !error ? <span className="note" role="status">{missing} Save is enabled when all required fields are filled.</span> : null}
        {error ? <div className="card" style={{ background: 'var(--warn-soft)', padding: 10 }} role="alert">{error}</div> : null}
        <div className="row" style={{ marginTop: 16, borderTop: '1px solid var(--line)', paddingTop: 12 }}>
          <button type="button" className="btn" onClick={onCancel}>Cancel</button>
          <span className="sp1" />
          <button type="button" className="btn pri" disabled={saving || missing !== null} title={missing ?? undefined} onClick={() => { void save(); }}>Save</button>
        </div>
      </div>
    </div>
  );
}
