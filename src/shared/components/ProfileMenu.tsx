import { useEffect, useRef, useState } from 'react';
import { highestRole, roleLabel } from '@/app/access/roleAccess';
import type { MockUser } from '@/store/authSlice';
import { TestRoleSwitch } from './TestRoleSwitch';

/** First letter of the name in upper case, or "?" when the name is empty. */
function avatarLetter(name: string | undefined) {
  const trimmed = (name ?? '').trim();
  return trimmed ? trimmed.charAt(0).toUpperCase() : '?';
}

/**
 * Signed-in user at the bottom of the sidebar: avatar, name and the highest role. Access still comes from all of the user's
 * roles; only the label is the highest one. The chevron opens the account menu (testing role switch and Sign out).
 */
export function ProfileMenu({ user, signingOut, onSignOut }: { user: MockUser; signingOut: boolean; onSignOut: () => void }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement | null>(null);

  // Close on a click outside the block or on Escape, like any dropdown menu.
  useEffect(() => {
    if (!open) return undefined;
    const onPointer = (event: MouseEvent) => { if (!root.current?.contains(event.target as Node)) setOpen(false); };
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onPointer); document.removeEventListener('keydown', onKey); };
  }, [open]);

  return (
    <div className="who" aria-label="Signed-in user" ref={root}>
      <button
        type="button"
        className="who-toggle"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Account menu for ${user.userName}`}
        title={user.email}
        onClick={() => setOpen((value) => !value)}
      >
        <span className="who-avatar" aria-hidden="true">{avatarLetter(user.userName)}</span>
        <span className="who-text">
          <span className="who-user">{user.userName}</span>
          <span className="who-role">{roleLabel(highestRole(user))}</span>
        </span>
        <span className={open ? 'who-chevron who-chevron--open' : 'who-chevron'} aria-hidden="true">▾</span>
      </button>
      {open ? (
        <div className="who-menu" role="menu" aria-label="Account">
          <TestRoleSwitch user={user} />
          <button type="button" role="menuitem" className="who-menu__item" onClick={onSignOut} disabled={signingOut}>
            {signingOut ? 'Signing out...' : 'Sign out'}
          </button>
        </div>
      ) : null}
    </div>
  );
}
