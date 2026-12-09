import { useEffect, useState } from 'react';
import { useHasPermission } from '@/app/access/SectionGuard';
import { IntegrationsBreadcrumb } from '../IntegrationsBreadcrumb';
import { IntegrationsTabs } from '../IntegrationsTabs';
import { useIntegrationDestinations, type IntegrationDestination } from '../hooks/useIntegrationDestinations';
import { DestinationWizard } from './DestinationWizard';
import { KIND_TO_API, kindFromApi, type DestinationKind } from './destinationConfig';
import type { DatabaseSchemaChange } from './databaseTables';

const KINDS: DestinationKind[] = ['REST API', 'Database', 'SFTP'];

export function DestinationsPage() {
  const canManage = useHasPermission('Integrations.Manage');
  const { destinations, loading, error, refetch, createDestination, updateDestination, deleteDestination } = useIntegrationDestinations();
  const [wizard, setWizard] = useState<{ kind: DestinationKind; dest: IntegrationDestination | null } | null>(null);
  // The result of an action taken on this page (save, pause, delete). Errors of a dialog stay in the dialog.
  const [notice, setNotice] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const openWizard = (next: { kind: DestinationKind; dest: IntegrationDestination | null }) => { setNotice(null); setWizard(next); };

  useEffect(() => { void refetch(); }, [refetch]);

  const items = destinations.filter((d) => kindFromApi(d.destinationType));

  const save = async (name: string, cfg: Record<string, string>, databaseChanges?: DatabaseSchemaChange[]) => {
    if (!wizard) return;
    const { destinationType, authMethod } = KIND_TO_API[wizard.kind];
    const body = {
      name, destinationType, authMethod, credentialRef: 'EnvironmentVariable', credentialPath: cfg.secret ?? '', configurationJson: JSON.stringify(cfg), deliveryMode: 'OnApproval',
      ...(databaseChanges && databaseChanges.length > 0 ? { databaseChanges } : {}),
    };
    if (wizard.dest) await updateDestination(wizard.dest.id, { ...body, version: wizard.dest.version });
    else await createDestination(body);
    setWizard(null);
    setNotice({ tone: 'success', text: `${name} saved.` });
  };

  const togglePause = async (d: IntegrationDestination) => {
    try {
      await updateDestination(d.id, { isEnabled: !d.isEnabled, version: d.version });
      await refetch();
      setNotice({ tone: 'success', text: `${d.name} ${d.isEnabled ? 'paused. Exports to it wait and are sent when you resume it.' : 'resumed. Exports that waited are sent now.'}` });
    } catch (e) {
      setNotice({ tone: 'error', text: e instanceof Error ? e.message : 'The change failed.' });
    }
  };

  const remove = async (d: IntegrationDestination) => {
    try {
      await deleteDestination(d.id);
      setNotice({ tone: 'success', text: `${d.name} deleted.` });
    } catch (e) {
      setNotice({ tone: 'error', text: e instanceof Error ? e.message : 'The destination could not be deleted.' });
    }
  };

  return (
    <>
      <div className="ph">
        <div>
          <IntegrationsBreadcrumb current="Destinations" />
          <h1>Integrations</h1>
          <p className="sub">Connect where documents come from and where results go.</p>
        </div>
      </div>
      <IntegrationsTabs current="destinations" />
      <div className="bar">
        {canManage && KINDS.map((k) => <button key={k} type="button" className="btn pri" onClick={() => openWizard({ kind: k, dest: null })}>Add {k}</button>)}
      </div>
      {notice ? <p className={`schema-editor__banner schema-editor__banner--${notice.tone}`} role={notice.tone === 'error' ? 'alert' : 'status'}>{notice.text}</p> : null}
      {error ? <p className="schema-editor__banner schema-editor__banner--error" role="alert">{error}</p> : null}
      {loading ? <p className="muted">Loading destinations…</p> : (
        <div className="tw">
          <table aria-label="Destinations">
            <thead><tr><th>Name</th><th>Type</th><th>Status</th><th></th></tr></thead>
            <tbody>
              {items.length === 0 ? <tr><td colSpan={4} className="muted">No destinations yet. Add one to start delivering results.</td></tr> : null}
              {items.map((d) => (
                <tr key={d.id}>
                  <td>{d.name}</td>
                  <td>{kindFromApi(d.destinationType)}</td>
                  <td><span className={`pill ${d.isEnabled ? 'p-ok' : 'p-n'}`}>{d.isEnabled ? 'Active' : 'Paused'}</span></td>
                  <td>
                    {canManage ? <button type="button" className="btn sm" aria-label={`Edit ${d.name}`} onClick={() => openWizard({ kind: kindFromApi(d.destinationType)!, dest: d })}>Edit</button> : null}{' '}
                    <button type="button" className="btn sm" aria-label={`${d.isEnabled ? 'Pause' : 'Resume'} ${d.name}`} onClick={() => { void togglePause(d); }}>{d.isEnabled ? 'Pause' : 'Resume'}</button>{' '}
                    {canManage ? <button type="button" className="btn sm" aria-label={`Delete ${d.name}`} onClick={() => { void remove(d); }}>Delete</button> : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {wizard ? (
        <DestinationWizard
          kind={wizard.kind}
          initialName={wizard.dest?.name}
          initialConfig={wizard.dest ? (JSON.parse(wizard.dest.configurationJson || '{}') as Record<string, string>) : undefined}
          onCancel={() => setWizard(null)}
          onSave={save}
        />
      ) : null}
    </>
  );
}
