import { useState } from 'react';
import { ColumnDirective, ColumnsDirective, GridComponent, Inject, Page, Sort } from '@syncfusion/ej2-react-grids';
import type { ConnectorDefinition } from '../connectorCatalog';
import './ConnectorConfigDialog.css';

export interface ConnectorGridRow {
  cardId: string;
  title: string;
  description: string;
  networkTeamRequest: string;
  savedName: string;
  status: string;
  isConnected: boolean;
  savedId?: string;
  apiType: string;
}

interface IntegrationConnectorGridProps {
  id: string;
  connectors: ConnectorDefinition[];
  savedByType: Map<string, { id?: string; name: string; status: string }>;
  onConnect: (cardId: string) => void;
  onDisconnect: (cardId: string, savedId?: string) => void;
}

export function IntegrationConnectorGrid({
  id,
  connectors,
  savedByType,
  onConnect,
  onDisconnect,
}: IntegrationConnectorGridProps) {
  // Track per-connector editable toggle state (defaults to true / editable)
  const [editableMap, setEditableMap] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    for (const c of connectors) {
      initial[c.cardId] = true;
    }
    return initial;
  });

  const toggleEditable = (cardId: string) => {
    setEditableMap((prev) => ({
      ...prev,
      [cardId]: !(prev[cardId] ?? true),
    }));
  };

  const rows: ConnectorGridRow[] = connectors.map((connector) => {
    const saved = savedByType.get(connector.apiType);
    const isConnected = Boolean(saved);
    return {
      cardId: connector.cardId,
      title: connector.title,
      description: connector.description,
      networkTeamRequest: connector.networkTeamRequest,
      savedName: saved?.name ?? '—',
      status: saved?.status ?? 'Not configured',
      isConnected,
      savedId: saved?.id,
      apiType: connector.apiType,
    };
  });

  const statusTemplate = (row: ConnectorGridRow) => {
    const isConnected = row.isConnected;
    return (
      <span
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 6,
          padding: '3px 8px',
          borderRadius: 12,
          fontSize: '0.75rem',
          fontWeight: 600,
          background: isConnected ? '#e0f2fe' : '#f1f5f9',
          color: isConnected ? '#0369a1' : '#64748b',
        }}
      >
        <span
          style={{
            width: 6,
            height: 6,
            borderRadius: '50%',
            background: isConnected ? '#0284c7' : '#94a3b8',
          }}
        />
        {isConnected ? 'Connected' : 'Not configured'}
      </span>
    );
  };

  const actionTemplate = (row: ConnectorGridRow) => {
    const isEditable = editableMap[row.cardId] ?? true;
    const isConnected = row.isConnected;

    return (
      <div className="connector-grid-action-cell">
        {/* Connect / Disconnect button */}
        {isConnected ? (
          <button
            type="button"
            className={`connector-btn-disconnect ${!isEditable ? 'connector-btn-disabled' : ''}`}
            disabled={!isEditable}
            title={isEditable ? 'Disconnect this integration' : 'Switch toggle to Editable to disconnect'}
            onClick={() => onDisconnect(row.cardId, row.savedId)}
          >
            Disconnect
          </button>
        ) : (
          <button
            type="button"
            className={`connector-btn-connect ${!isEditable ? 'connector-btn-disabled' : ''}`}
            disabled={!isEditable}
            title={isEditable ? 'Connect this integration' : 'Switch toggle to Editable to connect'}
            onClick={() => onConnect(row.cardId)}
          >
            Connect
          </button>
        )}

        {/* Editable / Non-editable Toggle */}
        <label
          className="connector-toggle-wrapper"
          title={isEditable ? 'Currently Editable — click to lock' : 'Currently Locked — click to make editable'}
        >
          <span className="connector-toggle-switch">
            <input
              type="checkbox"
              checked={isEditable}
              onChange={() => toggleEditable(row.cardId)}
              aria-label={`Toggle editable for ${row.title}`}
            />
            <span className="connector-toggle-slider" />
          </span>
          <span className={`connector-toggle-label ${isEditable ? 'editable' : 'readonly'}`}>
            {isEditable ? 'Editable' : 'Locked'}
          </span>
        </label>
      </div>
    );
  };

  return (
    <div style={{ background: '#ffffff', borderRadius: 10, border: '1px solid #e2e8f0', overflow: 'hidden' }}>
      <GridComponent
        id={id}
        dataSource={rows}
        allowPaging
        allowSorting
        pageSettings={{ pageSize: 10 }}
        height="auto"
        gridLines="Horizontal"
      >
        <ColumnsDirective>
          <ColumnDirective field="title" headerText="Connector" width="160" textAlign="Left" headerTextAlign="Left" />
          <ColumnDirective field="description" headerText="What it does" width="220" textAlign="Left" headerTextAlign="Left" />
          <ColumnDirective field="networkTeamRequest" headerText="Network team request" textAlign="Left" headerTextAlign="Left" />
          <ColumnDirective field="savedName" headerText="Saved name" width="150" textAlign="Left" headerTextAlign="Left" />
          <ColumnDirective field="status" headerText="Status" width="140" template={statusTemplate} textAlign="Left" headerTextAlign="Left" />
          <ColumnDirective headerText="Action" width="210" template={actionTemplate} allowSorting={false} textAlign="Left" headerTextAlign="Left" />
        </ColumnsDirective>
        <Inject services={[Page, Sort]} />
      </GridComponent>
    </div>
  );
}