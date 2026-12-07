import { useState } from 'react';
import { useHasPermission } from '@/app/access/SectionGuard';
import { IntegrationsBreadcrumb } from '../IntegrationsBreadcrumb';
import { IntegrationsTabs } from '../IntegrationsTabs';
import { ErrorState, LoadingState } from '@/shared/components/StateViews';
import { EnvironmentVariableDialog } from './EnvironmentVariableDialog';
import type { EnvironmentVariableDto } from './environmentVariablesApi';
import { useDeleteEnvironmentVariable, useEnvironmentVariables } from './useEnvironmentVariables';

export function EnvironmentVariablesPage() {
  const canManage = useHasPermission('Integrations.Manage');
  const varsQuery = useEnvironmentVariables();
  const deleteMutation = useDeleteEnvironmentVariable();

  const [dialog, setDialog] = useState<{ open: boolean; variable: EnvironmentVariableDto | null }>({
    open: false,
    variable: null,
  });
  const [confirmDelete, setConfirmDelete] = useState<EnvironmentVariableDto | null>(null);
  const [message, setMessage] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);

  const items = varsQuery.data ?? [];

  const handleDelete = async (v: EnvironmentVariableDto) => {
    setMessage(null);
    try {
      await deleteMutation.mutateAsync(v.id);
      setMessage({ tone: 'success', text: `Variable ${v.name} was deleted.` });
      setConfirmDelete(null);
    } catch (err) {
      setMessage({
        tone: 'error',
        text: err instanceof Error ? err.message : `Failed to delete variable ${v.name}.`,
      });
      setConfirmDelete(null);
    }
  };

  return (
    <>
      <div className="ph">
        <div>
          <IntegrationsBreadcrumb current="Environment variables" />
          <h1>Integrations</h1>
          <p className="sub">Connect where documents come from and where results go.</p>
        </div>
      </div>
      <IntegrationsTabs current="env" />
      <div className="bar">
        {canManage ? <button type="button" className="btn pri" onClick={() => setDialog({ open: true, variable: null })}>Create variable</button> : null}
        <span className="note">Secrets are encrypted. Saved values cannot be read back.</span>
      </div>

      {message ? (
        <p
          className={`schema-editor__banner schema-editor__banner--${message.tone}`}
          role={message.tone === 'error' ? 'alert' : 'status'}
          style={{ marginBottom: 16 }}
        >
          {message.text}
        </p>
      ) : null}

      {varsQuery.isError ? (
        <ErrorState
          title="Environment variables unavailable"
          description={varsQuery.error instanceof Error ? varsQuery.error.message : 'Failed to load variables.'}
          onRetry={() => { void varsQuery.refetch(); }}
        />
      ) : varsQuery.isPending ? (
        <LoadingState title="Loading environment variables" />
      ) : (
        <div className="tw">
          <table aria-label="Environment variables">
            <thead>
              <tr>
                <th>Name</th>
                <th>Type</th>
                <th>Value</th>
                <th>Description</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {items.length === 0 ? <tr><td colSpan={5} className="muted">No environment variables yet. Create one to reference it as env:VAR_NAME.</td></tr> : null}
              {items.map((v) => (
                <tr key={v.id}>
                  <td>
                    <span className="mono">{v.name}</span>
                  </td>
                  <td>
                    secret
                  </td>
                  <td>
                    ••••••••
                  </td>
                  <td>{v.description || <span className="muted">—</span>}</td>
                  <td>
                    {canManage ? (<div>
                      <button
                        type="button"
                        className="btn sm"
                        aria-label={`Edit ${v.name}`}
                        onClick={() => setDialog({ open: true, variable: v })}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        className="btn sm"
                        aria-label={`Delete ${v.name}`}
                        onClick={() => setConfirmDelete(v)}
                      >
                        Delete
                      </button>
                    </div>) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <EnvironmentVariableDialog
        open={dialog.open}
        variable={dialog.variable}
        existingNames={items.map((x) => x.name)}
        onClose={() => setDialog({ open: false, variable: null })}
        onSuccess={(msg) => setMessage({ tone: 'success', text: msg })}
      />

      {confirmDelete ? (
        <div className="ov" onKeyDown={(e) => { if (e.key === 'Escape') setConfirmDelete(null); }}>
          <div className="dlg" role="alertdialog" aria-modal="true" aria-labelledby="var-del-title">
            <h2 id="var-del-title">Delete {confirmDelete.name}?</h2>
            <p>
              Are you sure you want to delete environment variable <span className="mono">env:{confirmDelete.name}</span>?
              Connectors referencing this secret will fail if it is removed.
            </p>
            <div className="row">
              <button type="button" className="btn" autoFocus onClick={() => setConfirmDelete(null)}>Cancel</button>
              <button type="button" className="btn pri" disabled={deleteMutation.isPending} onClick={() => { void handleDelete(confirmDelete); }}>
                {deleteMutation.isPending ? 'Deleting…' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
