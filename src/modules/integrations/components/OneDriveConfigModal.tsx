import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { useIntegrationSources } from '../hooks/useIntegrationSources';
import { fetchOneDriveFiles, testOneDriveConnection, type OneDriveConnectionRequest } from '../services/oneDriveCredentialService';
import { registerFetchedDocuments } from '../services/oneDriveDocumentImport';
import './OneDriveConfigModal.css';

interface OneDriveConfigModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (summary: { sourceId: string; sourceName: string; importedCount: number; folderLabel: string }) => void;
}

type Step = 'authentication' | 'location' | 'loading';

type OneDriveFormState = OneDriveConnectionRequest;

const DEFAULT_FILE_TYPES = ['pdf', 'docx', 'png', 'jpg', 'jpeg'];

function createDefaultState(): OneDriveFormState {
  return {
    sourceName: 'OneDrive Source',
    directoryTenantId: '',
    clientId: '',
    credentialPath: '',
    driveId: '',
    accountType: 'Business',
    authMode: 'Application',
    externalShare: false,
    folderPath: '',
    folderItemId: '',
    includeSubfolders: false,
    maxDepth: 5,
    fileTypes: DEFAULT_FILE_TYPES,
    fileNameFilter: '*',
    maxFileSizeMb: 50,
    scheduleEnabled: true,
    scheduleMinutes: 15,
    maxItemsPerRun: 1000,
  };
}

export function OneDriveConfigModal({ isOpen, onClose, onSuccess }: OneDriveConfigModalProps) {
  const titleId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const { createSource } = useIntegrationSources();
  const [step, setStep] = useState<Step>('authentication');
  const [formData, setFormData] = useState<OneDriveFormState>(() => createDefaultState());
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [connectionMessage, setConnectionMessage] = useState<string | null>(null);

  const folderLabel = useMemo(
    () => (formData.externalShare ? formData.folderItemId || 'Shared folder item' : formData.folderPath || '/'),
    [formData.externalShare, formData.folderItemId, formData.folderPath],
  );

  const resetState = () => {
    setStep('authentication');
    setFormData(createDefaultState());
    setLoading(false);
    setError(null);
    setConnectionMessage(null);
  };

  const handleDialogClose = () => {
    resetState();
    onClose();
  };

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !loading) {
        handleDialogClose();
      }
    };

    document.addEventListener('keydown', onKeyDown);
    dialogRef.current?.querySelector<HTMLElement>('input, button, select')?.focus();
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [isOpen, loading]);

  if (!isOpen) {
    return null;
  }

  const updateField = <K extends keyof OneDriveFormState>(field: K, value: OneDriveFormState[K]) => {
    setFormData((previous) => ({ ...previous, [field]: value }));
  };

  const toggleFileType = (extension: string) => {
    setFormData((previous) => {
      const selected = previous.fileTypes.includes(extension)
        ? previous.fileTypes.filter((item) => item !== extension)
        : [...previous.fileTypes, extension];

      return { ...previous, fileTypes: selected };
    });
  };

  const buildRequest = (): OneDriveConnectionRequest => ({
    ...formData,
    fileTypes: [...formData.fileTypes],
  });

  const handleNext = async () => {
    setLoading(true);
    setError(null);
    setConnectionMessage(null);

    try {
      await testOneDriveConnection(buildRequest());
      setConnectionMessage('Connection verified. Continue to choose the folder and import settings.');
      setStep('location');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Connection test failed');
    } finally {
      setLoading(false);
    }
  };

  const handleImport = async () => {
    setLoading(true);
    setError(null);
    setConnectionMessage(null);

    try {
      const request = buildRequest();
      await testOneDriveConnection(request);
      const source = await createSource({
        name: formData.sourceName,
        sourceType: 'OneDrive',
        authMethod: 'ServiceAccount',
        credentialRef: 'EnvironmentVariable',
        credentialPath: formData.credentialPath,
        configurationJson: JSON.stringify({
          accountType: formData.accountType,
          authMode: formData.authMode,
          directoryTenantId: formData.directoryTenantId,
          clientId: formData.clientId,
          driveId: formData.driveId,
          externalShare: formData.externalShare,
          folderPath: formData.folderPath,
          folderItemId: formData.folderItemId,
          includeSubfolders: formData.includeSubfolders,
          maxDepth: formData.maxDepth,
          fileTypes: formData.fileTypes,
          fileNameFilter: formData.fileNameFilter,
          maxFileSizeMb: formData.maxFileSizeMb,
          scheduleEnabled: formData.scheduleEnabled,
          scheduleMinutes: formData.scheduleMinutes,
          maxItemsPerRun: formData.maxItemsPerRun,
        }),
        notes: 'Imported from the OneDrive connector dialog.',
      });

      const files = await fetchOneDriveFiles(request);
      const importedDocuments = registerFetchedDocuments(files);
      onSuccess({
        sourceId: source.id,
        sourceName: source.name,
        importedCount: importedDocuments.length,
        folderLabel,
      });
      handleDialogClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to import OneDrive files');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="onedrive-dialog-backdrop" onClick={handleDialogClose}>
      <div
        ref={dialogRef}
        id="onedrive-modal"
        className="onedrive-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="onedrive-dialog-header">
          <h2 id={titleId}>Connect OneDrive</h2>
          <button type="button" className="onedrive-dialog-close" aria-label="Close" onClick={handleDialogClose}>
            ×
          </button>
        </div>

        <div className="onedrive-dialog-body">
          <p className="onedrive-dialog-subtitle">
            Configure the Microsoft 365 source connector and register imported files into the Documents workflow.
          </p>

          {error && (
            <div className="onedrive-alert onedrive-alert-error" role="alert">
              <p className="font-medium">Connection Error</p>
              <p>{error}</p>
            </div>
          )}

          {connectionMessage && (
            <div className="onedrive-alert onedrive-alert-success" role="status">
              <p className="font-medium">Connection Ready</p>
              <p>{connectionMessage}</p>
            </div>
          )}

          {step === 'authentication' && (
            <form
              className="onedrive-form"
              onSubmit={(event) => {
                event.preventDefault();
                void handleNext();
              }}
            >
              <div className="onedrive-section">
                <label htmlFor="onedrive-source-name">Source name</label>
                <input
                  id="onedrive-source-name"
                  type="text"
                  value={formData.sourceName}
                  onChange={(event) => updateField('sourceName', event.target.value)}
                  disabled={loading}
                  required
                />
              </div>

              <div className="onedrive-grid">
                <div>
                  <label htmlFor="onedrive-account-type">Account type</label>
                  <select
                    id="onedrive-account-type"
                    value={formData.accountType}
                    onChange={(event) => updateField('accountType', event.target.value as OneDriveFormState['accountType'])}
                    disabled={loading}
                  >
                    <option value="Business">Business</option>
                    <option value="Personal" disabled>
                      Personal (Not available yet)
                    </option>
                  </select>
                </div>

                <div>
                  <label htmlFor="onedrive-auth-mode">Access type</label>
                  <select
                    id="onedrive-auth-mode"
                    value={formData.authMode}
                    onChange={(event) => updateField('authMode', event.target.value as OneDriveFormState['authMode'])}
                    disabled={loading}
                  >
                    <option value="Application">Application</option>
                    <option value="Delegated" disabled>
                      Delegated (Not available yet)
                    </option>
                  </select>
                </div>
              </div>

              <div className="onedrive-grid">
                <div>
                  <label htmlFor="onedrive-directory-tenant-id">Microsoft Entra tenant</label>
                  <input
                    id="onedrive-directory-tenant-id"
                    type="text"
                    value={formData.directoryTenantId}
                    onChange={(event) => updateField('directoryTenantId', event.target.value)}
                    placeholder="contoso.onmicrosoft.com"
                    disabled={loading}
                    required
                  />
                </div>

                <div>
                  <label htmlFor="onedrive-client-id">Application (client) id</label>
                  <input
                    id="onedrive-client-id"
                    type="text"
                    value={formData.clientId}
                    onChange={(event) => updateField('clientId', event.target.value)}
                    placeholder="00000000-0000-0000-0000-000000000000"
                    disabled={loading}
                    required
                  />
                </div>
              </div>

              <div className="onedrive-grid">
                <div>
                  <label htmlFor="onedrive-credential-path">Credential reference</label>
                  <input
                    id="onedrive-credential-path"
                    type="text"
                    value={formData.credentialPath}
                    onChange={(event) => updateField('credentialPath', event.target.value)}
                    placeholder="ONEDRIVE_CLIENT_SECRET"
                    disabled={loading}
                    required
                  />
                  <p className="onedrive-hint">Environment variable name or secret-store reference. No inline secrets.</p>
                </div>

                <div>
                  <label htmlFor="onedrive-drive-id">Drive id</label>
                  <input
                    id="onedrive-drive-id"
                    type="text"
                    value={formData.driveId}
                    onChange={(event) => updateField('driveId', event.target.value)}
                    placeholder="b!xxxxxxxxxxxxx"
                    disabled={loading}
                    required
                  />
                </div>
              </div>

              <div className="onedrive-actions">
                <button type="button" className="onedrive-btn-secondary" onClick={handleDialogClose} disabled={loading}>
                  Cancel
                </button>
                <button type="submit" className="onedrive-btn-primary" disabled={loading}>
                  {loading ? 'Testing...' : 'Next'}
                </button>
              </div>
            </form>
          )}

          {step === 'location' && (
            <form
              className="onedrive-form"
              onSubmit={(event) => {
                event.preventDefault();
                void handleImport();
              }}
            >
              <div className="onedrive-section">
                <label className="onedrive-toggle-label">
                  <input
                    type="checkbox"
                    checked={formData.externalShare}
                    onChange={(event) => updateField('externalShare', event.target.checked)}
                    disabled={loading}
                  />
                  Folder shared by another organisation
                </label>
                <p className="onedrive-hint">Turn on for a supplier folder shared with you from another tenant.</p>
              </div>

              {formData.externalShare ? (
                <div className="onedrive-section">
                  <label htmlFor="onedrive-folder-item-id">Shared folder item id</label>
                  <input
                    id="onedrive-folder-item-id"
                    type="text"
                    value={formData.folderItemId}
                    onChange={(event) => updateField('folderItemId', event.target.value)}
                    placeholder="AAMkAG..."
                    disabled={loading}
                    required
                  />
                </div>
              ) : (
                <div className="onedrive-section">
                  <label htmlFor="onedrive-folder-path">Folder path</label>
                  <input
                    id="onedrive-folder-path"
                    type="text"
                    value={formData.folderPath}
                    onChange={(event) => updateField('folderPath', event.target.value)}
                    placeholder="/Invoices"
                    disabled={loading}
                  />
                </div>
              )}

              <div className="onedrive-grid">
                <div className="onedrive-section">
                  <label className="onedrive-toggle-label">
                    <input
                      type="checkbox"
                      checked={formData.includeSubfolders}
                      onChange={(event) => updateField('includeSubfolders', event.target.checked)}
                      disabled={loading}
                    />
                    Include subfolders
                  </label>
                </div>

                <div className="onedrive-section">
                  <label htmlFor="onedrive-max-depth">Max depth</label>
                  <input
                    id="onedrive-max-depth"
                    type="number"
                    min={1}
                    max={20}
                    value={formData.maxDepth}
                    onChange={(event) => updateField('maxDepth', Number(event.target.value))}
                    disabled={loading || !formData.includeSubfolders}
                  />
                </div>
              </div>

              <div className="onedrive-section">
                <label>File types</label>
                <div className="onedrive-checkbox-grid">
                  {['pdf', 'docx', 'png', 'jpg', 'jpeg'].map((extension) => (
                    <label key={extension} className="onedrive-toggle-label">
                      <input
                        type="checkbox"
                        checked={formData.fileTypes.includes(extension)}
                        onChange={() => toggleFileType(extension)}
                        disabled={loading}
                      />
                      .{extension}
                    </label>
                  ))}
                </div>
              </div>

              <div className="onedrive-grid">
                <div>
                  <label htmlFor="onedrive-file-name-filter">File name filter</label>
                  <input
                    id="onedrive-file-name-filter"
                    type="text"
                    value={formData.fileNameFilter}
                    onChange={(event) => updateField('fileNameFilter', event.target.value)}
                    placeholder="*"
                    disabled={loading}
                  />
                </div>

                <div>
                  <label htmlFor="onedrive-max-file-size">Max file size (MB)</label>
                  <input
                    id="onedrive-max-file-size"
                    type="number"
                    min={1}
                    max={100}
                    value={formData.maxFileSizeMb}
                    onChange={(event) => updateField('maxFileSizeMb', Number(event.target.value))}
                    disabled={loading}
                  />
                </div>
              </div>

              <div className="onedrive-grid">
                <div className="onedrive-section">
                  <label className="onedrive-toggle-label">
                    <input
                      type="checkbox"
                      checked={formData.scheduleEnabled}
                      onChange={(event) => updateField('scheduleEnabled', event.target.checked)}
                      disabled={loading}
                    />
                    Schedule sync
                  </label>
                </div>

                <div className="onedrive-section">
                  <label htmlFor="onedrive-schedule-minutes">Schedule interval (minutes)</label>
                  <input
                    id="onedrive-schedule-minutes"
                    type="number"
                    min={5}
                    max={1440}
                    value={formData.scheduleMinutes}
                    onChange={(event) => updateField('scheduleMinutes', Number(event.target.value))}
                    disabled={loading || !formData.scheduleEnabled}
                  />
                </div>
              </div>

              <div className="onedrive-section">
                <label htmlFor="onedrive-max-items-per-run">Max items per run</label>
                <input
                  id="onedrive-max-items-per-run"
                  type="number"
                  min={1}
                  max={10000}
                  value={formData.maxItemsPerRun}
                  onChange={(event) => updateField('maxItemsPerRun', Number(event.target.value))}
                  disabled={loading}
                />
              </div>

              <div className="onedrive-summary-card">
                <strong>{formData.sourceName}</strong>
                <p>{formData.directoryTenantId || 'Tenant not set'} • {folderLabel}</p>
              </div>

              <div className="onedrive-actions">
                <button
                  type="button"
                  className="onedrive-btn-secondary"
                  onClick={() => {
                    setStep('authentication');
                    setError(null);
                    setConnectionMessage(null);
                  }}
                  disabled={loading}
                >
                  ← Back
                </button>
                <button type="submit" className="onedrive-btn-success" disabled={loading}>
                  {loading ? 'Importing...' : 'Save & import'}
                </button>
              </div>
            </form>
          )}

          {step === 'loading' && (
            <div className="onedrive-loading">
              <div className="onedrive-spinner" aria-hidden="true" />
              <p>Importing your files...</p>
              <p className="onedrive-hint">This may take a moment</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}