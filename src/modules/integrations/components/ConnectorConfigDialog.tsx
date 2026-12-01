import { useState } from 'react';
import type { ConnectorDefinition } from '../connectorCatalog';
import './ConnectorConfigDialog.css';

interface ConnectorConfigDialogProps {
  connector: ConnectorDefinition;
  onClose: () => void;
  onSave: (values: Record<string, string>, documentId: string) => Promise<void>;
}

export function ConnectorConfigDialog({ connector, onClose, onSave }: ConnectorConfigDialogProps) {
  const [values, setValues] = useState<Record<string, string>>({});
  const [documentId, setDocumentId] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const networkFields = connector.fields.filter((field) => field.networkTeam);

  const handleSave = async () => {
    const missing = connector.fields.filter((field) => field.required && !values[field.name]?.trim());
    if (missing.length > 0) {
      setError(`Please complete the required fields: ${missing.map((field) => field.label).join(', ')}.`);
      return;
    }
    setSaving(true);
    setError('');
    try {
      await onSave(values, documentId.trim());
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Could not save this connector.');
    } finally {
      setSaving(false);
    }
  };

  const isWebUpload = connector.side === 'source' && connector.cardId === 'web-upload';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="connector-config-title"
      className="connector-dialog-overlay"
      onClick={(e) => {
        if (e.target === e.currentTarget && !saving) onClose();
      }}
    >
      <div className="connector-dialog-panel">
        {/* Header */}
        <div className="connector-dialog-header">
          <div className="connector-dialog-title-group">
            <div className="connector-dialog-icon-badge" aria-hidden="true">
              {connector.icon}
            </div>
            <div>
              <h2 id="connector-config-title">{connector.title}</h2>
              <p className="connector-dialog-description">{connector.description}</p>
            </div>
          </div>
          <button
            type="button"
            className="connector-dialog-close"
            onClick={onClose}
            aria-label="Close dialog"
            disabled={saving}
          >
            ✕
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="connector-dialog-body">
          {/* Network Team Request Card */}
          <section className="connector-dialog-card connector-dialog-card-network">
            <div className="connector-dialog-card-network-title">
              <span aria-hidden="true">🔒</span> Network &amp; Identity Team Request
            </div>
            <p>{connector.networkTeamRequest}</p>
          </section>

          {/* Input & Output Context Cards */}
          <div className="connector-dialog-io-grid">
            <div className="connector-dialog-io-card">
              <div className="connector-dialog-io-label">Input / Configuration</div>
              <p className="connector-dialog-io-value">{connector.inputSummary}</p>
            </div>
            <div className="connector-dialog-io-card">
              <div className="connector-dialog-io-label">Expected Output</div>
              <p className="connector-dialog-io-value">{connector.outputSummary}</p>
            </div>
          </div>

          {/* Form Fields */}
          {connector.fields.length > 0 && (
            <div className="connector-dialog-form-section">
              <h3 className="connector-dialog-form-section-title">Configuration Parameters</h3>
              {connector.fields.map((field) => (
                <div key={field.name} className="connector-dialog-field">
                  <label htmlFor={`field-${field.name}`} className="connector-dialog-label">
                    <span>{field.label}</span>
                    {field.required && <span className="connector-dialog-required" title="Required">*</span>}
                    {field.networkTeam && <span className="connector-dialog-tag-network">Network Team</span>}
                  </label>
                  <input
                    id={`field-${field.name}`}
                    className="connector-dialog-input"
                    value={values[field.name] ?? ''}
                    placeholder={field.placeholder}
                    aria-label={field.label}
                    onChange={(event) =>
                      setValues((current) => ({ ...current, [field.name]: event.target.value }))
                    }
                  />
                  {field.help && <span className="connector-dialog-help">{field.help}</span>}
                </div>
              ))}
            </div>
          )}

          {/* Destination Document ID Field */}
          {connector.side === 'destination' && (
            <div className="connector-dialog-field">
              <label htmlFor="field-document-id" className="connector-dialog-label">
                <span>Document ID to deliver now</span>
                <span className="connector-dialog-help" style={{ fontWeight: 400 }}>(Optional)</span>
              </label>
              <input
                id="field-document-id"
                className="connector-dialog-input"
                value={documentId}
                placeholder="Paste a document ID from the Documents list to deliver immediately"
                aria-label="Document id"
                onChange={(event) => setDocumentId(event.target.value)}
              />
              <span className="connector-dialog-help">
                Leave blank to save the destination configuration without triggering an immediate test delivery.
              </span>
            </div>
          )}

          {/* Network Team Notice */}
          {networkFields.length > 0 && (
            <div className="connector-dialog-notice">
              <strong>Notice:</strong> Fields marked <span className="connector-dialog-tag-network">Network Team</span> are saved as a connection placeholder. External delivery remains pending until network firewall rules or tenant consent are configured. Secret values are never stored directly; only environment variable names are referenced.
            </div>
          )}

          {/* Error Message */}
          {error && (
            <div role="alert" className="connector-dialog-error">
              {error}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="connector-dialog-footer">
          <button
            type="button"
            className="connector-dialog-btn connector-dialog-btn-secondary"
            onClick={onClose}
            disabled={saving}
          >
            Cancel
          </button>
          <button
            type="button"
            className="connector-dialog-btn connector-dialog-btn-primary"
            onClick={handleSave}
            disabled={saving}
          >
            {saving ? 'Saving…' : isWebUpload ? 'Open Upload' : 'Save Configuration'}
          </button>
        </div>
      </div>
    </div>
  );
}
