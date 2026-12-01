import { useState } from 'react';
import { DESTINATION_CONNECTORS, connectorByCardId } from '../connectorCatalog';
import { useIntegrationDestinations } from '../hooks/useIntegrationDestinations';
import { ConnectorConfigDialog } from './ConnectorConfigDialog';
import { IntegrationConnectorGrid } from './IntegrationConnectorGrid';

export function IntegrationDestinationsTab() {
  const { destinations, createDestination, deleteDestination, testConnection, manualDelivery, refetch } =
    useIntegrationDestinations();
  const [activeCardId, setActiveCardId] = useState<string | null>(null);
  const [notice, setNotice] = useState('');
  const active = activeCardId ? connectorByCardId('destination', activeCardId) : undefined;

  const configuredFor = (apiType: string) => destinations.find((destination) => destination.destinationType === apiType);

  const handleSave = async (values: Record<string, string>, documentId: string) => {
    if (!active) return;
    const credentialPath = active.credentialPathField ? values[active.credentialPathField] ?? '' : '';
    const created = await createDestination({
      name: `${active.title} ${new Date().toISOString().slice(0, 16)}`,
      destinationType: active.apiType,
      authMethod: active.authMethod,
      credentialRef: 'EnvironmentVariable',
      credentialPath,
      configurationJson: JSON.stringify({
        ...values,
        mode: active.cardId === 'local-inbox' ? 'local-inbox' : 'external-placeholder',
        networkTeamRequest: active.networkTeamRequest,
        expectedOutput: active.outputSummary,
      }),
      deliveryMode: active.deliveryMode ?? 'Manual',
      notes: `Network team: ${active.networkTeamRequest}`,
    });

    if (active.cardId === 'local-inbox') {
      const tested = await testConnection(created.id);
      let deliveryNote = '';
      if (documentId) {
        const delivered = await manualDelivery(created.id, [documentId]);
        deliveryNote = ` Delivered ${delivered.documentCount} document(s). Status: ${delivered.status}.`;
      }
      setNotice(`Local inbox ${created.id} saved. Test: ${tested.result}. ${tested.message ?? ''}${deliveryNote}`);
    } else {
      setNotice(
        `${active.title} saved as a network-team placeholder (${created.id}). External delivery is not run until ${active.networkTeamRequest}`,
      );
    }
    setActiveCardId(null);
    await refetch();
  };

  const handleConnect = (cardId: string) => {
    setActiveCardId(cardId);
  };

  const handleDisconnect = async (cardId: string, savedId?: string) => {
    if (!savedId) return;
    const confirmed = window.confirm(`Are you sure you want to disconnect this destination?`);
    if (!confirmed) return;
    try {
      await deleteDestination(savedId);
      await refetch();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Could not disconnect destination');
    }
  };

  const savedByType = new Map(
    destinations.map((destination) => [
      destination.destinationType,
      { id: destination.id, name: destination.name, status: destination.status },
    ]),
  );

  return (
    <div style={{ padding: '24px 0' }}>
      {notice && (
        <p role="status" style={{ background: '#f3f8f3', border: '1px solid #cde5cd', borderRadius: 6, padding: 12 }}>
          {notice}
        </p>
      )}
      {active && (
        <ConnectorConfigDialog
          connector={active}
          onClose={() => setActiveCardId(null)}
          onSave={handleSave}
        />
      )}
      <IntegrationConnectorGrid
        id="integration-destinations-grid"
        connectors={DESTINATION_CONNECTORS}
        savedByType={savedByType}
        onConnect={handleConnect}
        onDisconnect={handleDisconnect}
      />
    </div>
  );
}