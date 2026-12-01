import { Outlet } from 'react-router-dom';
import { UnauthorizedPage } from '@/shared/components/UnauthorizedPage';
import { useAppSelector } from '@/store/hooks';
import { canAccess, type AppSection } from './roleAccess';

/** Route guard: renders the child routes only when the signed-in user may open the section. */
export function SectionGuard({ section }: { section: AppSection }) {
  const user = useAppSelector((state) => state.auth.user);
  return canAccess(user, section) ? <Outlet /> : <UnauthorizedPage />;
}

/** Hook form of {@link canAccess} for menus and buttons. */
export function useCanAccess() {
  const user = useAppSelector((state) => state.auth.user);
  return (section: AppSection) => canAccess(user, section);
}
