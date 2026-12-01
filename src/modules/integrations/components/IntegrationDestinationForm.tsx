import { useState } from 'react';
import { ButtonComponent } from '@syncfusion/ej2-react-buttons';
import { useIntegrationDestinations } from '../hooks/useIntegrationDestinations';

interface IntegrationDestinationFormProps {
  destinationType: string;
  onSuccess: () => void;
  onCancel: () => void;
}

/**
 * Destination-specific configuration details
 */
const DESTINATION_CONFIGS: Record<string, any> = {
  SharePoint: {
    title: 'SharePoint Configuration',
    description: 'Configure where to deliver processed documents in SharePoint',
    fields: [
      { name: 'siteUrl', label: 'Site URL', type: 'text',
        placeholder: 'https://tenant.sharepoint.com/sites/processed',
        helperText: 'Full URL to the SharePoint site',
        required: true
      },
      { name: 'libraryName', label: 'Document Library', type: 'text',
        placeholder: 'Processed Documents',
        helperText: 'Name of the document library',
        required: true
      },
      { name: 'folderPath', label: 'Folder Path (optional)', type: 'text',
        placeholder: '/2024/Q1/Invoices',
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
      { name: 'versioning', label: 'Enable Versioning', type: 'checkbox',
        helperText: 'Keep version history for documents'
      },
    ],
  },
  SAP: {
    title: 'SAP Configuration',
    description: 'Configure RFC connection to SAP for document delivery',
    fields: [
      { name: 'rfcDestination', label: 'RFC Destination', type: 'text',
        placeholder: 'SAP_DESTINATION_NAME',
        helperText: 'SAP RFC destination name (configured in SAP)',
        required: true
      },
      { name: 'appServer', label: 'SAP App Server (optional)', type: 'text',
        placeholder: 'sap-server.example.com',
        helperText: 'SAP application server hostname'
      },
      { name: 'client', label: 'SAP Client', type: 'number',
        placeholder: '100',
        helperText: 'SAP client number'
      },
      { name: 'user', label: 'SAP Username (optional)', type: 'text',
        placeholder: 'idp_user',
        helperText: 'SAP user (if not using service account)'
      },
      { name: 'credentialPath', label: 'Credential Reference', type: 'text',
        placeholder: 'e.g., SAP_CREDENTIALS or vault://secrets/sap',
        helperText: 'Environment variable or vault path for password',
        required: true
      },
      { name: 'documentRepository', label: 'Document Repository Path', type: 'text',
        placeholder: '/bobj/info/documents',
        helperText: 'Path in SAP for storing documents',
        required: true
      },
      { name: 'archiveKey', label: 'Archive Key (optional)', type: 'text',
        placeholder: 'SAP_AR_OBJECT',
        helperText: 'SAP Archive link configuration'
      },
    ],
  },
  AmazonS3: {
    title: 'Amazon S3 Configuration',
    description: 'Configure S3 bucket for document storage',
    fields: [
      { name: 'bucket', label: 'S3 Bucket Name', type: 'text',
        placeholder: 'processed-documents',
        helperText: 'Name of the S3 bucket',
        required: true
      },
      { name: 'region', label: 'AWS Region', type: 'text',
        placeholder: 'us-east-1',
        helperText: 'AWS region code',
        required: true
      },
      { name: 'prefix', label: 'S3 Key Prefix', type: 'text',
        placeholder: 'invoices/2024/',
        helperText: 'Path prefix for objects in bucket'
      },
      { name: 'authMethod', label: 'Authentication', type: 'select',
        options: [
          { text: 'IAM Credentials', value: 'IAM' },
          { text: 'Access Keys', value: 'AccessKeys' },
          { text: 'STS Assume Role', value: 'AssumeRole' },
        ],
        required: true
      },
      { name: 'credentialPath', label: 'Credential Reference', type: 'text',
        placeholder: 'e.g., AWS_CREDENTIALS or vault://secrets/aws',
        helperText: 'Environment variable or vault path',
        required: true
      },
      { name: 'encryption', label: 'Encryption', type: 'select',
        options: [
          { text: 'None', value: 'None' },
          { text: 'AES256', value: 'AES256' },
          { text: 'KMS', value: 'KMS' },
        ]
      },
      { name: 'serverSideEncryption', label: 'Enable Server-Side Encryption', type: 'checkbox' },
    ],
  },
  RESTWebhook: {
    title: 'REST Webhook Configuration',
    description: 'Configure webhook endpoint for document delivery',
    fields: [
      { name: 'webhookUrl', label: 'Webhook URL', type: 'text',
        placeholder: 'https://example.com/webhooks/documents/invoice',
        helperText: 'External system endpoint URL',
        required: true
      },
      { name: 'method', label: 'HTTP Method', type: 'select',
        options: [
          { text: 'POST', value: 'POST' },
          { text: 'PUT', value: 'PUT' },
          { text: 'PATCH', value: 'PATCH' },
        ],
        required: true
      },
      { name: 'authMethod', label: 'Authentication', type: 'select',
        options: [
          { text: 'None', value: 'None' },
          { text: 'API Key (Header)', value: 'ApiKey' },
          { text: 'Bearer Token', value: 'BearerToken' },
          { text: 'Basic Auth', value: 'BasicAuth' },
        ],
        required: true
      },
      { name: 'credentialPath', label: 'Credential Reference', type: 'text',
        placeholder: 'e.g., WEBHOOK_API_KEY or vault://secrets/webhook',
        helperText: 'Environment variable or vault path for auth credentials',
        required: true
      },
      { name: 'headers', label: 'Custom Headers (JSON)', type: 'textarea',
        placeholder: '{"X-Custom-Header": "value", "Content-Type": "application/json"}',
        helperText: 'Additional HTTP headers'
      },
      { name: 'retryPolicy', label: 'Retry Policy', type: 'select',
        options: [
          { text: 'None', value: 'None' },
          { text: 'Exponential Backoff', value: 'Exponential' },
          { text: 'Linear Backoff', value: 'Linear' },
        ]
      },
      { name: 'maxRetries', label: 'Max Retries', type: 'number',
        placeholder: '3',
        helperText: 'Number of retry attempts'
      },
    ],
  },
  Salesforce: {
    title: 'Salesforce Configuration',
    description: 'Configure Salesforce CRM for document delivery',
    fields: [
      { name: 'instanceUrl', label: 'Salesforce Instance URL', type: 'text',
        placeholder: 'https://yourinstance.salesforce.com',
        helperText: 'Your Salesforce instance URL',
        required: true
      },
      { name: 'clientId', label: 'Client ID (OAuth)', type: 'text',
        placeholder: '3MVG...',
        helperText: 'Salesforce OAuth connected app client ID',
        required: true
      },
      { name: 'authMethod', label: 'Authentication', type: 'select',
        options: [
          { text: 'OAuth2 (Recommended)', value: 'OAuth2' },
          { text: 'Service Account (JWT)', value: 'JWT' },
        ],
        required: true
      },
      { name: 'credentialPath', label: 'Credential Reference', type: 'text',
        placeholder: 'e.g., SALESFORCE_OAUTH_TOKEN or vault://secrets/salesforce',
        helperText: 'Environment variable or vault path for OAuth token',
        required: true
      },
      { name: 'objectName', label: 'Target Object', type: 'text',
        placeholder: 'ContentVersion',
        helperText: 'Salesforce object to store documents in',
        required: true
      },
      { name: 'parentIdField', label: 'Parent ID Field', type: 'text',
        placeholder: 'ContentDocumentId',
        helperText: 'Lookup field to link document to parent record'
      },
      { name: 'folderId', label: 'Library Folder ID (optional)', type: 'text',
        placeholder: '005xx000001Sv3AAE',
        helperText: 'Salesforce Files library folder ID'
      },
    ],
  },
  Dynamics: {
    title: 'Microsoft Dynamics Configuration',
    description: 'Configure Dynamics CRM for document delivery',
    fields: [
      { name: 'organizationUrl', label: 'Organization URL', type: 'text',
        placeholder: 'https://org.crm.dynamics.com',
        helperText: 'Your Dynamics organization URL',
        required: true
      },
      { name: 'authMethod', label: 'Authentication', type: 'select',
        options: [
          { text: 'OAuth2 (Recommended)', value: 'OAuth2' },
          { text: 'Service Principal', value: 'ServiceAccount' },
        ],
        required: true
      },
      { name: 'credentialPath', label: 'Credential Reference', type: 'text',
        placeholder: 'e.g., DYNAMICS_OAUTH_TOKEN or vault://secrets/dynamics',
        helperText: 'Environment variable or vault path',
        required: true
      },
      { name: 'entityName', label: 'Entity Name', type: 'text',
        placeholder: 'annotations',
        helperText: 'Dynamics entity for storing documents',
        required: true
      },
      { name: 'documentLibraryType', label: 'Storage Type', type: 'select',
        options: [
          { text: 'Annotations (native notes)', value: 'Annotations' },
          { text: 'SharePoint Integration', value: 'SharePoint' },
        ]
      },
    ],
  },
};

export function IntegrationDestinationForm({ destinationType, onSuccess, onCancel }: IntegrationDestinationFormProps) {
  const { createDestination, loading } = useIntegrationDestinations();
  const config = DESTINATION_CONFIGS[destinationType] || DESTINATION_CONFIGS.SharePoint;
  const [formData, setFormData] = useState<Record<string, any>>({
    name: `${destinationType} Destination`,
    destinationType,
    authMethod: 'OAuth2',
    credentialRef: 'EnvironmentVariable',
    credentialPath: '',
    deliveryMode: 'Manual',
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
        destinationType: formData.destinationType,
        authMethod: formData.authMethod,
        credentialRef: formData.credentialRef,
        credentialPath: formData.credentialPath,
        deliveryMode: formData.deliveryMode,
        configurationJson: JSON.stringify(configData),
        notes: formData.notes,
      };
      await createDestination(payload);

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
          placeholder={`e.g., ${destinationType} - Main`}
          style={{
            padding: '8px 12px',
            border: '1px solid #ccc',
            borderRadius: '4px',
            fontSize: '14px',
          }}
          disabled={loading}
        />
      </div>

      {/* Delivery Mode */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
        <label style={{ fontWeight: 500, fontSize: '14px' }}>Delivery Mode *</label>
        <select
          value={formData.deliveryMode}
          onChange={(e) => handleChange('deliveryMode', e.target.value)}
          style={{
            padding: '8px 12px',
            border: '1px solid #ccc',
            borderRadius: '4px',
            fontSize: '14px',
          }}
        >
          <option value="Manual">Manual (User-triggered)</option>
          <option value="OnApproval">On Approval (Automatic)</option>
          <option value="OnSchedule">On Schedule (Batch)</option>
          <option value="OnChangeNotification">On Notification (Real-time)</option>
        </select>
        <small style={{ color: '#999', fontSize: '12px' }}>When to send documents to this destination</small>
      </div>

      {/* Destination-specific fields */}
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
