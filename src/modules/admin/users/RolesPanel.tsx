import { ROLE_LABELS, ROLE_ORDER } from '@/app/access/roleAccess';

// Mirrors the server role → permission map (bold-idp-server RolePermissionMap). Read only.
const ROWS: Array<{ label: string; roles: string[] }> = [
  { label: 'Manage users and roles', roles: ['TenantAdmin'] },
  { label: 'View the admin audit log', roles: ['TenantAdmin'] },
  { label: 'Create, edit and publish schemas', roles: ['TenantAdmin', 'SchemaDesigner'] },
  { label: 'View schemas', roles: ['TenantAdmin', 'SchemaDesigner'] },
  { label: 'Integrations', roles: ['TenantAdmin', 'SchemaDesigner'] },
  { label: 'Upload and view documents', roles: ['TenantAdmin', 'SchemaDesigner', 'DocumentProcessor', 'ManualReviewOperator', 'ProcessingSupervisor'] },
  { label: 'Open the review queue and work reviews', roles: ['TenantAdmin', 'ManualReviewOperator', 'ProcessingSupervisor'] },
  { label: 'Assign reviews to others', roles: ['TenantAdmin', 'ProcessingSupervisor'] },
  { label: 'Read the review audit trail', roles: ['TenantAdmin', 'ProcessingSupervisor'] },
  { label: 'Override and force-unlock reviews', roles: ['TenantAdmin'] },
];

/** Admin > Roles: what each of the five fixed roles can do. */
export function RolesPanel() {
  return (
    <>
      <div className="tw">
        <table>
          <thead>
            <tr>
              <th>Permission</th>
              {ROLE_ORDER.map((role) => <th key={role}>{ROLE_LABELS[role]}</th>)}
            </tr>
          </thead>
          <tbody>
            {ROWS.map((row) => (
              <tr key={row.label}>
                <td>{row.label}</td>
                {ROLE_ORDER.map((role) => {
                  const yes = row.roles.includes(role);
                  return <td key={role}><span className={`pill ${yes ? 'p-ok' : 'p-n'}`}>{yes ? 'Yes' : 'No'}</span></td>;
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="note" style={{ marginTop: 8 }}>
        Roles are fixed. A user can have several roles. Document Processor, Manual Review Operator and Processing Supervisor
        can be limited to selected schemas.
      </p>
    </>
  );
}
