import { useState } from 'react';
import { useAppSelector } from '@/store/hooks';
import { canAccess } from '@/app/access/roleAccess';
import { SchemaCatalogPage } from '@/features/schema-management';
import { UsersPanel } from '../users/UsersPanel';
import { RolesPanel } from '../users/RolesPanel';
import { AuditPanel } from '../users/AuditPanel';
import { AiSettingsPanel } from '../ai/AiSettingsPanel';

type Tab = 'Users' | 'Roles' | 'Audit' | 'AI' | 'Schemas';
const TABS: Tab[] = ['Users', 'Roles', 'Audit', 'AI', 'Schemas'];

export function AdminPage() {
  const user = useAppSelector((state) => state.auth.user);
  // Only the tabs the user's roles allow are rendered; the others are removed.
  const allowed: Record<Tab, boolean> = {
    Users: canAccess(user, 'adminUsers'),
    Roles: canAccess(user, 'adminUsers'),
    Audit: canAccess(user, 'adminAudit'),
    AI: canAccess(user, 'adminAi'),
    Schemas: canAccess(user, 'adminSchemas'),
  };
  const usable = TABS.filter((item) => allowed[item]);
  const [selected, setSelected] = useState<Tab | null>(null);
  const tab = selected && allowed[selected] ? selected : usable[0] ?? null;

  return (
    <>
      <div className="ph">
        <div>
          <h1>Admin</h1>
          <p className="sub">People, access, AI and schemas for this tenant.</p>
        </div>
      </div>

      <div className="tabs" role="tablist" aria-label="Administration sections">
        {usable.map((item) => (
          <button key={item} type="button" role="tab" aria-selected={tab === item} onClick={() => setSelected(item)}>
            {item}
          </button>
        ))}
      </div>
      {usable.length === 0 ? <p className="note">You do not have access to any administration section.</p> : null}

      {tab === 'Users' ? <UsersPanel /> : null}
      {tab === 'Roles' ? <RolesPanel /> : null}
      {tab === 'Audit' ? <AuditPanel /> : null}
      {tab === 'AI' ? <AiSettingsPanel /> : null}
      {tab === 'Schemas' ? <SchemaCatalogPage /> : null}
    </>
  );
}
