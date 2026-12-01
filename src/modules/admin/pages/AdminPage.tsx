import { useState } from 'react';
import { useAppSelector } from '@/store/hooks';
import { canAccess } from '@/app/access/roleAccess';
import { SchemaCatalogPage } from '@/features/schema-management';
import { UsersPanel } from '../users/UsersPanel';
import { RolesPanel } from '../users/RolesPanel';
import { AuditPanel } from '../users/AuditPanel';

type Tab = 'Users' | 'Roles' | 'Audit' | 'Schemas';

export function AdminPage() {
  const user = useAppSelector((state) => state.auth.user);
  const tabs: Tab[] = [
    ...(canAccess(user, 'adminUsers') ? (['Users', 'Roles'] as Tab[]) : []),
    ...(canAccess(user, 'adminAudit') ? (['Audit'] as Tab[]) : []),
    ...(canAccess(user, 'adminSchemas') ? (['Schemas'] as Tab[]) : []),
  ];
  const [selected, setSelected] = useState<Tab | null>(null);
  const tab = selected && tabs.includes(selected) ? selected : tabs[0];

  return (
    <>
      <div className="ph">
        <div>
          <h1>Admin</h1>
          <p className="sub">People, access and schemas for this tenant.</p>
        </div>
      </div>

      {tabs.length === 0 ? (
        <p className="note">You do not have access to any administration section.</p>
      ) : (
        <div className="tabs" role="tablist" aria-label="Administration sections">
          {tabs.map((item) => (
            <button key={item} type="button" role="tab" aria-selected={tab === item} onClick={() => setSelected(item)}>
              {item}
            </button>
          ))}
        </div>
      )}

      {tab === 'Users' ? <UsersPanel /> : null}
      {tab === 'Roles' ? <RolesPanel /> : null}
      {tab === 'Audit' ? <AuditPanel /> : null}
      {tab === 'Schemas' ? <SchemaCatalogPage /> : null}
    </>
  );
}
