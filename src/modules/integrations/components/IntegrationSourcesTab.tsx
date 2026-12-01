import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AppRoutes } from '@/app/routing/RouteConstants';
import { SOURCE_CONNECTORS, connectorByCardId } from '../connectorCatalog';
import { useIntegrationSources } from '../hooks/useIntegrationSources';
import { ConnectorConfigDialog } from './ConnectorConfigDialog';
import { IntegrationConnectorGrid } from './IntegrationConnectorGrid';
import { OneDriveConfigModal } from './OneDriveConfigModal';

export function IntegrationSourcesTab() {
  const navigate = useNavigate();
  const { sources, createSource, deleteSource, refetch } = useIntegrationSources();
  const [activeCardId, setActiveCardId] = useState<string | null>(null);
  const [showOneDriveModal, setShowOneDriveModal] = useState(false);
  const active = activeCardId ? connectorByCardId('source', activeCardId) : undefined;

  const configuredFor = (apiType: string) => sources.find((source) => source.sourceType === apiType);

  const handleSave = async (values: Record<string, string>) => {
    if (!active) return;
    if (active.cardId === 'web-upload') {
      navigate('/documents/upload');
      return;
    }
    if (active.cardId === 'onedrive') {
      setActiveCardId(null);
      setShowOneDriveModal(true);
      return;
    }

    const credentialPath = active.credentialPathField ? values[active.credentialPathField] ?? '' : '';
    await createSource({
      name: values.name?.trim() || active.title,
      sourceType: active.apiType,
      authMethod: active.authMethod,
      credentialRef: 'EnvironmentVariable',
      credentialPath,
      configurationJson: JSON.stringify({
        ...values,
        networkTeamRequest: active.networkTeamRequest,
        expectedOutput: active.outputSummary,
        status: 'placeholder',
      }),
      notes: `Network team: ${active.networkTeamRequest}`,
    });
    setActiveCardId(null);
    await refetch();
  };

  const handleConnect = (cardId: string) => {
    if (cardId === 'web-upload') {
      navigate('/documents/upload');
      return;
    }
    if (cardId === 'onedrive') {
      setShowOneDriveModal(true);
      return;
    }
    if (cardId === 'email-inbox') {
      navigate(AppRoutes.integrationsEmail);
      return;
    }
    setActiveCardId(cardId);
  };

  const handleDisconnect = async (cardId: string, savedId?: string) => {
    if (!savedId) return;
    const confirmed = window.confirm(`Are you sure you want to disconnect this source?`);
    if (!confirmed) return;
    try {
      await deleteSource(savedId);
      await refetch();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Could not disconnect source');
    }
  };

  const savedByType = new Map(
    sources.map((source) => [source.sourceType, { id: source.id, name: source.name, status: source.status }]),
  );

  return (
    <div style={{ padding: '24px 0' }}>
      {showOneDriveModal && (
        <OneDriveConfigModal
          isOpen={showOneDriveModal}
          onClose={() => setShowOneDriveModal(false)}
          onSuccess={() => {
            setShowOneDriveModal(false);
            void refetch();
            navigate('/documents/repository');
          }}
        />
      )}
      {active && (
        <ConnectorConfigDialog
          connector={active}
          onClose={() => setActiveCardId(null)}
          onSave={handleSave}
        />
      )}
      <IntegrationConnectorGrid
        id="integration-sources-grid"
        connectors={SOURCE_CONNECTORS}
        savedByType={savedByType}
        onConnect={handleConnect}
        onDisconnect={handleDisconnect}
      />
    </div>
  );
}