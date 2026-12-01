import { useState } from 'react';
import { TextBoxComponent } from '@syncfusion/ej2-react-inputs';
import { DropDownListComponent } from '@syncfusion/ej2-react-dropdowns';
import { ButtonComponent } from '@syncfusion/ej2-react-buttons';
import { useIntegrationSources } from '../hooks/useIntegrationSources';

interface IntegrationSourceFormProps {
  sourceType: string;
  onSuccess: () => void;
  onCancel: () => void;
}

interface FormData {
  name: string;
  sourceType: string;
  authMethod: string;
  credentialRef: string;
  credentialPath: string;
  configurationJson: string;
  notes: string;
}

/**
 * Source-specific configuration details
 */
const SOURCE_CONFIGS: Record<string, any> = {
  EmailInbox: {
    title: 'Email Inbox Configuration',
    description: 'Connect to an email inbox to receive documents via email',
    fields: [
      { name: 'emailAddress', label: 'Email Address', type: 'text', placeholder: 'invoices@your-tenant.example', required: true },
      { name: 'folderName', label: 'Folder Name', type: 'text', placeholder: 'INBOX', required: true },
      { name: 'authMethod', label: 'Authentication', type: 'select', 
        options: [
          { text: 'OAuth2 (Recommended)', value: 'OAuth2' },
          { text: 'Basic Auth (Username/Password)', value: 'BasicAuth' },
          { text: 'Service Account', value: 'ServiceAccount' },
        ],
        required: true 
      },
      { name: 'credentialPath', label: 'Credential Reference', type: 'text', 
        placeholder: 'e.g., EMAIL_OAUTH_TOKEN or vault://secrets/email-creds',
        helperText: 'Environment variable name or vault path. Never inline secrets.',
        required: true 
      },
      { name: 'processingRules', label: 'Processing Rules (JSON)', type: 'textarea', 
        placeholder: '{"allowedExtensions": [".pdf", ".doc", ".docx"], "maxFileSize": 104857600}',
        required: false 
      },
    ],
  },
  SharedFolder: {
    title: 'Watched Folder Configuration',
    description: 'Monitor a shared network folder for new documents',
    fields: [
      { name: 'folderPath', label: 'Folder Path (UNC)', type: 'text', 
        placeholder: '\\\\server\\share\\inbox',
        helperText: 'UNC path to the shared folder',
        required: true 
      },
      { name: 'username', label: 'Username (optional)', type: 'text', placeholder: 'domain\\username' },
      { name: 'credentialPath', label: 'Password Reference', type: 'text',
        placeholder: 'e.g., SHARED_FOLDER_PASSWORD or vault://secrets/smb-creds',
        helperText: 'Environment variable or vault path for credentials',
        required: false 
      },
      { name: 'processingFolder', label: 'Processing Subfolder', type: 'text', 
        placeholder: 'processing',
        helperText: 'Subfolder to move files while processing'
      },
      { name: 'archiveFolder', label: 'Archive Subfolder', type: 'text', 
        placeholder: 'archive',
        helperText: 'Subfolder to move processed files'
      },
      { name: 'errorFolder', label: 'Error Subfolder', type: 'text',
        placeholder: 'errors',
        helperText: 'Subfolder to move failed files'
      },
      { name: 'pollIntervalSeconds', label: 'Poll Interval (seconds)', type: 'number', 
        placeholder: '300',
        helperText: 'How often to check for new files'
      },
    ],
  },
  OneDrive: {
    title: 'OneDrive Configuration',
    description: 'Phase 1 supports application-only Business OneDrive and SharePoint sources',
    fields: [
      { name: 'accountType', label: 'Account Type', type: 'select',
        options: [
          { text: 'Business', value: 'Business' },
          { text: 'Personal (Not available yet)', value: 'Personal', disabled: true },
        ],
        required: true
      },
      { name: 'authMode', label: 'Access Mode', type: 'select',
        options: [
          { text: 'Application', value: 'Application' },
          { text: 'Delegated (Not available yet)', value: 'Delegated', disabled: true },
        ],
        required: true
      },
      { name: 'directoryTenantId', label: 'Microsoft Entra Tenant', type: 'text',
        placeholder: 'contoso.onmicrosoft.com',
        helperText: 'Directory tenant used for application-only access',
        required: true
      },
      { name: 'clientId', label: 'Application (client) ID', type: 'text',
        placeholder: '00000000-0000-0000-0000-000000000000',
        helperText: 'Microsoft Entra application identifier',
        required: true
      },
      { name: 'credentialPath', label: 'Credential Reference', type: 'text',
        placeholder: 'ONEDRIVE_CLIENT_SECRET',
        helperText: 'Environment variable or vault path for the application secret',
        required: true
      },
      { name: 'driveId', label: 'Drive ID', type: 'text',
        placeholder: 'b!xxxxxxxxxxxxx',
        helperText: 'The OneDrive or SharePoint drive identifier',
        required: true
      },
      { name: 'folderPath', label: 'Folder Path', type: 'text',
        placeholder: '/Documents/Invoices',
        helperText: 'Optional folder path inside the drive'
      },
      { name: 'folderItemId', label: 'Shared Folder Item ID', type: 'text',
        placeholder: 'AAMkAG...',
        helperText: 'Required for externally shared folders'
      },
      { name: 'externalShare', label: 'External Share', type: 'checkbox',
        helperText: 'Use this when the folder is shared from another tenant'
      },
      { name: 'includeSubfolders', label: 'Include Subfolders', type: 'checkbox',
        helperText: 'Recursively import files from nested folders'
      },
      { name: 'maxDepth', label: 'Max Depth', type: 'number',
        placeholder: '5',
        helperText: 'Maximum recursive folder depth'
      },
      { name: 'fileTypes', label: 'File Types (comma-separated)', type: 'text',
        placeholder: 'pdf,docx,png',
        helperText: 'Limit imported files to these extensions'
      },
      { name: 'fileNameFilter', label: 'File Name Filter', type: 'text',
        placeholder: '*',
        helperText: 'Glob pattern for matching file names'
      },
      { name: 'maxFileSizeMb', label: 'Max File Size (MB)', type: 'number',
        placeholder: '50',
        helperText: 'Skip files larger than this limit'
      },
      { name: 'scheduleEnabled', label: 'Schedule Sync', type: 'checkbox',
        helperText: 'Enable background sync scheduling'
      },
      { name: 'scheduleMinutes', label: 'Schedule Interval (minutes)', type: 'number',
        placeholder: '15',
        helperText: 'How often to sync when scheduling is enabled'
      },
    ],
  },
  SharePoint: {
    title: 'SharePoint Configuration',
    description: 'Connect to SharePoint to access document libraries',
    fields: [
      { name: 'siteUrl', label: 'Site URL', type: 'text',
        placeholder: 'https://tenant.sharepoint.com/sites/documents',
        helperText: 'Full URL to the SharePoint site',
        required: true
      },
      { name: 'libraryName', label: 'Library Name', type: 'text',
        placeholder: 'Invoices',
        helperText: 'Name of the document library to sync',
        required: true
      },
      { name: 'folderPath', label: 'Folder Path (optional)', type: 'text',
        placeholder: '/Invoices/2024/Q1',
        helperText: 'Specific folder within the library'
      },
      { name: 'authMethod', label: 'Authentication', type: 'select',
        options: [
          { text: 'OAuth2 (Recommended)', value: 'OAuth2' },
          { text: 'Service Principal', value: 'ServiceAccount' },
        ],
        required: true
      },
      { name: 'credentialPath', label: 'Credential Reference', type: 'text',
        placeholder: 'e.g., SHAREPOINT_OAUTH_TOKEN or vault://secrets/sharepoint',
        helperText: 'Environment variable or vault path',
        required: true
      },
      { name: 'incremental', label: 'Incremental Sync', type: 'checkbox',
        helperText: 'Only sync new/changed files since last sync'
      },
      { name: 'changeNotifications', label: 'Change Notifications', type: 'checkbox',
        helperText: 'Subscribe to SharePoint change notifications for real-time sync'
      },
    ],
  },
  REST: {
    title: 'REST API Configuration',
    description: 'Receive documents via REST API endpoint',
    fields: [
      { name: 'apiEndpoint', label: 'API Endpoint', type: 'text',
        placeholder: 'POST /api/v1/integrations/sources/webhook',
        helperText: 'Your Bold IDP webhook endpoint (read-only, for reference)',
        required: true,
        readonly: true
      },
      { name: 'authMethod', label: 'Authentication', type: 'select',
        options: [
          { text: 'API Key', value: 'ApiKey' },
          { text: 'Bearer Token', value: 'BearerToken' },
          { text: 'OAuth2', value: 'OAuth2' },
        ],
        required: true
      },
      { name: 'credentialPath', label: 'Credential Reference', type: 'text',
        placeholder: 'e.g., REST_API_KEY or vault://secrets/rest-api',
        helperText: 'Environment variable or vault path for API credentials',
        required: true
      },
      { name: 'allowedIPs', label: 'Allowed IPs (CIDR)', type: 'textarea',
        placeholder: '10.0.0.0/8\n192.168.0.0/16',
        helperText: 'IP addresses allowed to call this endpoint (one per line)'
      },
    ],
  },
  Webhooks: {
    title: 'Webhooks Configuration',
    description: 'Receive real-time notifications from external systems',
    fields: [
      { name: 'webhookUrl', label: 'Webhook URL', type: 'text',
        placeholder: 'https://idp.example.com/webhooks/sources/xxx',
        helperText: 'Where external systems send webhook events',
        readonly: true,
        required: true
      },
      { name: 'secretKey', label: 'Secret Key', type: 'text',
        placeholder: 'auto-generated',
        helperText: 'Used to sign webhook payloads (auto-generated)',
        readonly: true
      },
      { name: 'subscribedEvents', label: 'Subscribed Events (JSON)', type: 'textarea',
        placeholder: '["document.uploaded", "invoice.created", "order.submitted"]',
        helperText: 'Comma-separated list of event types to listen for',
        required: true
      },
    ],
  },
};

const authMethodOptions = [
  { text: 'None', value: 'None' },
  { text: 'API Key', value: 'ApiKey' },
  { text: 'OAuth2', value: 'OAuth2' },
  { text: 'Basic Auth', value: 'BasicAuth' },
  { text: 'Bearer Token', value: 'BearerToken' },
  { text: 'Service Account', value: 'ServiceAccount' },
];

export function IntegrationSourceForm({ sourceType, onSuccess, onCancel }: IntegrationSourceFormProps) {
  const { createSource, loading } = useIntegrationSources();
  const config = SOURCE_CONFIGS[sourceType] || SOURCE_CONFIGS.EmailInbox;
  const [formData, setFormData] = useState<Record<string, any>>({
    name: `${sourceType} Source`,
    sourceType,
    authMethod: 'OAuth2',
    credentialRef: 'EnvironmentVariable',
    credentialPath: '',
    configurationJson: '{}',
    notes: '',
  });
  const [error, setError] = useState<string | null>(null);

  const handleChange = (field: string, value: any) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    try {
      if (!formData.name.trim()) {
        setError('Name is required');
        return;
      }

      if (!formData.credentialPath.trim()) {
        setError('Credential path is required');
        return;
      }

      // Build configuration JSON from form fields
      const configData: Record<string, any> = {};
      config.fields.forEach((field: any) => {
        if (field.name !== 'credentialPath' && field.name !== 'authMethod' && formData[field.name] !== undefined) {
          configData[field.name] = formData[field.name];
        }
      });

      const payload = {
        name: formData.name,
        sourceType: formData.sourceType,
        authMethod: formData.authMethod,
        credentialRef: formData.credentialRef,
        credentialPath: formData.credentialPath,
        configurationJson: JSON.stringify(configData),
        notes: formData.notes,
      };
      await createSource(payload);

      onSuccess();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
    }
  };

  return (
    <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div>
        <h3 style={{ margin: '0 0 4px 0', fontSize: '16px', fontWeight: 600 }}>{config.title}</h3>
        <p style={{ margin: '0 0 12px 0', color: '#666', fontSize: '13px' }}>{config.description}</p>
      </div>

      {error && (
        <div
          style={{
            padding: '12px',
            backgroundColor: '#ffebee',
            color: '#c62828',
            borderRadius: '4px',
            fontSize: '13px',
          }}
        >
          {error}
        </div>
      )}

      {/* Name */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
        <label style={{ fontWeight: 500, fontSize: '14px' }}>Integration Name *</label>
        <input
          type="text"
          value={formData.name}
          onChange={(e) => handleChange('name', e.target.value)}
          placeholder={`e.g., ${sourceType} - Main`}
          style={{
            padding: '8px 12px',
            border: '1px solid #ccc',
            borderRadius: '4px',
            fontSize: '14px',
          }}
          disabled={loading}
        />
      </div>

      {/* Source-specific fields */}
      {config.fields.map((field: any) => (
        <div key={field.name} style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <label style={{ fontWeight: 500, fontSize: '14px' }}>
            {field.label} {field.required ? '*' : ''}
          </label>

          {field.type === 'text' || field.type === 'number' ? (
            <input
              type={field.type}
              value={formData[field.name] || ''}
              onChange={(e) => handleChange(field.name, e.target.value)}
              placeholder={field.placeholder}
              disabled={field.readonly || loading}
              style={{
                padding: '8px 12px',
                border: field.readonly ? '1px solid #e0e0e0' : '1px solid #ccc',
                borderRadius: '4px',
                fontSize: '14px',
                backgroundColor: field.readonly ? '#f5f5f5' : '#fff',
              }}
            />
          ) : field.type === 'textarea' ? (
            <textarea
              value={formData[field.name] || ''}
              onChange={(e) => handleChange(field.name, e.target.value)}
              placeholder={field.placeholder}
              disabled={field.readonly || loading}
              style={{
                padding: '8px 12px',
                border: field.readonly ? '1px solid #e0e0e0' : '1px solid #ccc',
                borderRadius: '4px',
                fontSize: '14px',
                minHeight: '80px',
                fontFamily: 'monospace',
                backgroundColor: field.readonly ? '#f5f5f5' : '#fff',
              }}
            />
          ) : field.type === 'select' ? (
            <select
              value={formData[field.name] || ''}
              onChange={(e) => handleChange(field.name, e.target.value)}
              disabled={field.readonly || loading}
              style={{
                padding: '8px 12px',
                border: '1px solid #ccc',
                borderRadius: '4px',
                fontSize: '14px',
              }}
            >
              <option value="">Select an option</option>
              {field.options?.map((opt: any) => (
                <option key={opt.value} value={opt.value}>
                  {opt.text}
                </option>
              ))}
            </select>
          ) : field.type === 'checkbox' ? (
            <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 'normal' }}>
              <input
                type="checkbox"
                checked={formData[field.name] || false}
                onChange={(e) => handleChange(field.name, e.target.checked)}
                disabled={loading}
              />
              {field.label}
            </label>
          ) : null}

          {field.helperText && (
            <small style={{ color: '#999', fontSize: '12px', marginTop: '-2px' }}>{field.helperText}</small>
          )}
        </div>
      ))}

      {/* Notes */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
        <label style={{ fontWeight: 500, fontSize: '14px' }}>Notes</label>
        <textarea
          value={formData.notes}
          onChange={(e) => handleChange('notes', e.target.value)}
          placeholder="Optional notes for operators"
          style={{
            padding: '8px 12px',
            border: '1px solid #ccc',
            borderRadius: '4px',
            fontSize: '14px',
            minHeight: '60px',
          }}
          disabled={loading}
        />
      </div>

      {/* Buttons */}
      <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end', marginTop: '16px' }}>
        <ButtonComponent onClick={onCancel} disabled={loading}>
          Cancel
        </ButtonComponent>
        <ButtonComponent type="submit" isPrimary disabled={loading}>
          {loading ? 'Saving...' : 'Save & Connect'}
        </ButtonComponent>
      </div>
    </form>
  );
}
