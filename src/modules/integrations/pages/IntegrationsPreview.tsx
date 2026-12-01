import { useState } from 'react';

const connectors = [
  { name: 'SharePoint', status: 'Active', description: 'Tenant document source connected.' },
  { name: 'SAP', status: 'Active', description: 'Export target available for invoices.' },
  { name: 'Amazon S3', status: 'Disconnected', description: 'Archive sink not enabled in this demo.' },
  { name: 'REST webhook', status: 'Active', description: 'Event notifications enabled.' },
  { name: 'Salesforce', status: 'Disconnected', description: 'Not configured for the sample tenant.' },
  { name: 'Microsoft Dynamics', status: 'Disconnected', description: 'Reserved for future integration.' },
];

export function IntegrationsPreview() {
  const [tab, setTab] = useState<'src' | 'dst' | 'api' | 'env'>('src');

  return (
    <>
      <div className="ph">
        <div>
          <h1>Integrations</h1>
          <p className="sub">Connect where documents come from and where results go.</p>
        </div>
      </div>

      <div className="tabs" role="tablist" aria-label="Integrations tabs">
        <button type="button" role="tab" aria-selected={tab === 'src'} onClick={() => setTab('src')}>Sources</button>
        <button type="button" role="tab" aria-selected={tab === 'dst'} onClick={() => setTab('dst')}>Destinations</button>
        <button type="button" role="tab" aria-selected={tab === 'api'} onClick={() => setTab('api')}>API clients</button>
        <button type="button" role="tab" aria-selected={tab === 'env'} onClick={() => setTab('env')}>Environment variables</button>
      </div>

      {tab === 'src' ? (
        <div className="grid c3">
          {[
            ['Email inbox', 'invoices@your-tenant.example', 'Active'],
            ['Watched folder', '\\\\files\\inbox', 'Active'],
            ['Mobile upload link', 'Share with suppliers', 'Active'],
            ['REST API', 'POST /api/transactions', 'Active'],
          ].map(([name, value, status]) => (
            <div key={name} className="card">
              <b>{name}</b>
              <p className="note mono">{value}</p>
              <span className="pill p-ok">{status}</span>
            </div>
          ))}
        </div>
      ) : null}

      {tab === 'dst' ? (
        <div className="grid c3">
          {connectors.map((connector) => (
            <div key={connector.name} className="card">
              <b>{connector.name}</b>
              <p className="note">{connector.description}</p>
              <span className={`pill ${connector.status === 'Active' ? 'p-ok' : 'p-n'}`}>{connector.status === 'Active' ? 'Receiving approved documents' : 'Not connected'}</span>
              <div style={{ marginTop: 12 }}>
                <button type="button" className={connector.status === 'Active' ? 'btn' : 'btn pri'}>{connector.status === 'Active' ? 'Disconnect' : 'Connect'}</button>
              </div>
            </div>
          ))}
        </div>
      ) : null}

      {tab === 'api' ? (
        <>
          <div className="bar">
            <button type="button" className="btn pri">Create API client</button>
          </div>
          <div className="tw">
            <table>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Client ID</th>
                  <th>Flow</th>
                  <th>Token lifetime</th>
                </tr>
              </thead>
              <tbody>
                <tr><td>ERP connector</td><td className="mono">erp-7f3a91</td><td>Client credentials</td><td>60 min</td></tr>
                <tr><td>Mobile app</td><td className="mono">mob-02be14</td><td>Authorization code</td><td>15 min</td></tr>
              </tbody>
            </table>
          </div>
        </>
      ) : null}

      {tab === 'env' ? (
        <>
          <div className="bar">
            <button type="button" className="btn pri">Create variable</button>
            <span className="note">Secrets are encrypted. Saved values cannot be read back.</span>
          </div>
          <div className="tw">
            <table>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Type</th>
                  <th>Value</th>
                  <th>Description</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                <tr><td className="mono">ERP_TOKEN</td><td>secret</td><td>••••••••</td><td>SAP export token</td><td><button type="button" className="btn sm">Edit</button></td></tr>
              </tbody>
            </table>
          </div>
        </>
      ) : null}
    </>
  );
}
