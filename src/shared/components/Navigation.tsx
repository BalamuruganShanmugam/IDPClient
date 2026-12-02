import { useEffect, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { AppRoutes } from '@/app/routing/RouteConstants';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { clearAuthenticatedUser } from '@/store/authSlice';
import { clearActiveTenant } from '@/store/tenantSlice';
import { signOut } from '@/services/auth.service';
import { canAccess } from '@/app/access/roleAccess';
import { ProfileMenu } from './ProfileMenu';
import { subscribeToDocumentRepositoryChanges } from '@/services/document.service';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { getReviewQueue } from '@/features/review-workspace/api/reviewApi';
import { ReferenceIcon } from '@/shared/reference/ReferenceVisuals';

const REVIEW_PATH = /^\/(reviews?(\/|$)|documents\/[^/]+\/review(\/|$))/;

/**
 * Which top-level tab owns a path. Detail pages live outside the list routes, so the parent tab must stay
 * selected: every /review/* and /reviews/* page (queue, workspace, workbench, approvals) and a document's
 * /documents/:id/review belong to Review; all other /documents/* pages belong to Documents.
 */
export function getActiveSection(pathname: string) {
  const inReviews = REVIEW_PATH.test(pathname);
  return { inReviews, inDocuments: pathname.startsWith('/documents/') && !inReviews };
}

type IconName = Parameters<typeof ReferenceIcon>[0]['name'];

function NavItem({ enabled, to, icon, label }: { enabled: boolean; to: string; icon: IconName; label: string }) {
  if (!enabled) return null;
  return (
    <NavLink className="nav" to={to}>
      <ReferenceIcon name={icon} />
      {label}
    </NavLink>
  );
}

export function Navigation() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const user = useAppSelector((state) => state.auth.user);
  const can = (section: Parameters<typeof canAccess>[1]) => canAccess(user, section);
  const showReview = can('review');
  const [signingOut, setSigningOut] = useState(false);
  const [, setRefreshToken] = useState(0);
  const { pathname } = useLocation();
  const { inDocuments, inReviews } = getActiveSection(pathname);

  const queryClient = useQueryClient();

  useEffect(() => subscribeToDocumentRepositoryChanges(() => {
    setRefreshToken((value) => value + 1);
    void queryClient.invalidateQueries({ queryKey: ['reviewQueue'] });
    void queryClient.invalidateQueries({ queryKey: ['reviews'] });
  }), [queryClient]);

  // Actionable workload = Needs Review + In Review assigned to me (real queue data, not mock).
  // Same query keys as the queue chips so both stay in sync after claim/assign/approve.
  const countOpts = { staleTime: 0, refetchOnMount: 'always' as const, refetchInterval: 60_000, retry: false, enabled: showReview };
  const needsReviewQuery = useQuery({
    queryKey: ['reviewQueue', 'count', 'NeedsReview'],
    queryFn: async ({ signal }) => (await getReviewQueue({ page: 1, pageSize: 1, status: ['NeedsReview'] }, signal)).data.totalCount,
    ...countOpts,
  });
  const myInReviewQuery = useQuery({
    queryKey: ['reviewQueue', 'count', 'MyInReview'],
    queryFn: async ({ signal }) => (await getReviewQueue({ page: 1, pageSize: 1, status: ['InReview'], assignedTo: 'me' }, signal)).data.totalCount,
    ...countOpts,
  });
  const reviewCount = needsReviewQuery.data != null && myInReviewQuery.data != null
    ? needsReviewQuery.data + myInReviewQuery.data
    : undefined;

  const handleSignOut = async () => {
    setSigningOut(true);
    await signOut();
    queryClient.clear();
    dispatch(clearAuthenticatedUser());
    dispatch(clearActiveTenant());
    navigate(AppRoutes.login, { replace: true });
  };

  return (
    <nav className="side" aria-label="Main">
      <div className="logo">
        <b>B</b>
        <div>
          <span>Bold IDP</span>
          <small>Intelligent Document Processing</small>
        </div>
      </div>

      <h6>Work</h6>
      <NavLink className="nav" to={AppRoutes.dashboard} end>
        <ReferenceIcon name="home" />
        Home
      </NavLink>
      <NavLink className={({ isActive }) => (isActive || inDocuments ? 'nav active' : 'nav')} aria-current={inDocuments ? 'page' : undefined} to={AppRoutes.documentsRepository}>
        <ReferenceIcon name="docs" />
        Documents
      </NavLink>
      {showReview ? (
        <NavLink className={({ isActive }) => (isActive || inReviews ? 'nav active' : 'nav')} aria-current={inReviews ? 'page' : undefined} to={AppRoutes.reviewsQueue}>
          <ReferenceIcon name="review" />
          Review
          {reviewCount != null ? <span className="n">{reviewCount}</span> : null}
        </NavLink>
      ) : null}

      {can('integrations') ? <h6>Connect</h6> : null}
      <NavItem enabled={can('integrations')} to={AppRoutes.integrations} icon="plug" label="Integrations" />

      {can('monitor') || can('analytics') || can('admin') ? <h6>Operate</h6> : null}
      <NavItem enabled={can('monitor')} to={AppRoutes.monitor} icon="monitor" label="Monitor" />
      <NavItem enabled={can('analytics')} to={AppRoutes.analytics} icon="analytics" label="Analytics" />
      <NavItem enabled={can('admin')} to={AppRoutes.admin} icon="admin" label="Administration" />

      <div className="sp" />
      {user ? <ProfileMenu user={user} signingOut={signingOut} onSignOut={() => { void handleSignOut(); }} /> : null}
    </nav>
  );
}
