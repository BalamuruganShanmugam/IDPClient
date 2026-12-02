// TEMPORARY (S-RBAC-DEMO): testing-only role switch inside the account menu. Remove when role testing is complete.
import { useAppDispatch } from '@/store/hooks';
import { setAuthenticatedUser, type MockUser } from '@/store/authSlice';
import { ROLE_LABELS, ROLE_ORDER } from '@/app/access/roleAccess';
import { isTestRole, withTestRole, withoutTestRole } from '@/app/access/testRoleSwitch';

export function TestRoleSwitch({ user }: { user: MockUser }) {
  const dispatch = useAppDispatch();
  // "Signed-in roles" stands for the real roles of the session, however many there are.
  const value = user.testRoleOriginal ? user.role : '';

  return (
    <label className="who-menu__field">
      <span>Switch role (testing)</span>
      <select
        aria-label="Switch role (testing)"
        value={value}
        onChange={(event) => {
          const next = event.target.value;
          if (next === '') dispatch(setAuthenticatedUser(withoutTestRole(user)));
          else if (isTestRole(next)) dispatch(setAuthenticatedUser(withTestRole(user, next)));
        }}
      >
        <option value="">Signed-in roles</option>
        {ROLE_ORDER.map((key) => <option key={key} value={key}>{ROLE_LABELS[key]}</option>)}
      </select>
    </label>
  );
}
