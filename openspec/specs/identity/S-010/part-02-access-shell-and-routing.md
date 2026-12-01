# S-010-IMPL Client (bold-idp) — Part 2 of 5: Access, shell and routing

Read `README.md` in this folder first. Do the files below in order. Do not change any file that is not listed.

Part 2 adds role based access (which roles may open which section), guards the routes, hides navigation entries the user cannot open, and keeps the session-expiry bridge from signing the user back in after a 401.

| # | File | Action | Lines |
|---|---|---|---|
| 1 | `src/app/access/roleAccess.ts` | CREATE | 83 |
| 2 | `src/app/access/SectionGuard.tsx` | CREATE | 16 |
| 3 | `src/app/routing/RouteConstants.ts` | EDIT | - |
| 4 | `src/app/routing/routes.tsx` | REPLACE | 122 |
| 5 | `src/app/providers/SessionExpiryBridge.tsx` | REPLACE | 53 |
| 6 | `src/features/schema-management/guards/SchemaManagementGuard.tsx` | REPLACE | 23 |
| 7 | `src/shared/components/Navigation.tsx` | REPLACE | 142 |
| 8 | `src/modules/dashboard/pages/DashboardPage.tsx` | EDIT | - |
| 9 | `src/styles/reference.css` | EDIT | - |

---

### 1. CREATE `src/app/access/roleAccess.ts`

New file. Write the content below exactly, every line, nothing changed. Expected length: **83 lines**.

~~~~ts
// What each signed-in user may see. The server enforces every rule again on its API; these checks only decide which
// menu items, pages and buttons appear. Permission strings come from the server at sign-in (user.permissions).
import { effectivePermissions } from '@/features/review-workspace/permissions/rolePermissions';
import type { MockUser } from '@/store/authSlice';

export type AccessUser = Pick<MockUser, 'role' | 'roles' | 'permissions'>;

export type AppSection =
  | 'documents'
  | 'review'
  | 'integrations'
  | 'monitor'
  | 'analytics'
  | 'admin'
  | 'adminUsers'
  | 'adminAudit'
  | 'adminSchemas';

export const ROLE_LABELS: Record<string, string> = {
  TenantAdmin: 'Tenant Administrator',
  SchemaDesigner: 'Schema Designer',
  DocumentProcessor: 'Document Processor',
  ManualReviewOperator: 'Manual Review Operator',
  ProcessingSupervisor: 'Processing Supervisor',
};

/** Display order of the five roles (matches the server). */
export const ROLE_ORDER = ['TenantAdmin', 'SchemaDesigner', 'DocumentProcessor', 'ManualReviewOperator', 'ProcessingSupervisor'] as const;

/** Roles that can be limited to selected schemas. Tenant Administrator and Schema Designer always cover all schemas. */
export const SCHEMA_SCOPED_ROLES = new Set(['DocumentProcessor', 'ManualReviewOperator', 'ProcessingSupervisor']);

export function roleLabel(role: string | undefined | null) {
  return role ? ROLE_LABELS[role] ?? role : '';
}

/** All roles of the user: the server list when present, otherwise the single (mock) role. */
export function rolesOf(user: AccessUser | null | undefined): string[] {
  if (!user) return [];
  if (Array.isArray(user.roles) && user.roles.length > 0) return user.roles;
  return user.role ? [user.role] : [];
}

function hasAnyRole(user: AccessUser, roles: string[]) {
  return rolesOf(user).some((role) => roles.includes(role));
}

/** Permission check. Users from the server carry an explicit list; mock users fall back to their role. */
function hasPermission(user: AccessUser, permission: string) {
  if (Array.isArray(user.permissions)) return user.permissions.includes(permission);
  if (permission.startsWith('Admin.')) return hasAnyRole(user, ['TenantAdmin']);
  return effectivePermissions(user).includes(permission);
}

/**
 * Whether the user may open a section. A missing user (only possible outside the signed-in shell, e.g. isolated
 * component tests) sees everything, because the shell itself is behind ProtectedRoute.
 */
export function canAccess(user: AccessUser | null | undefined, section: AppSection): boolean {
  if (!user) return true;
  switch (section) {
    case 'documents':
      return true;
    case 'review':
      return hasPermission(user, 'Review.Read');
    case 'integrations':
      return hasAnyRole(user, ['TenantAdmin', 'SchemaDesigner']);
    case 'monitor':
      return hasAnyRole(user, ['TenantAdmin', 'SchemaDesigner', 'DocumentProcessor', 'ProcessingSupervisor']);
    case 'analytics':
      return hasAnyRole(user, ['TenantAdmin', 'SchemaDesigner', 'ProcessingSupervisor']);
    case 'adminUsers':
      return hasPermission(user, 'Admin.Users.Manage');
    case 'adminAudit':
      return hasPermission(user, 'Admin.Audit.Read');
    case 'adminSchemas':
      return hasAnyRole(user, ['TenantAdmin', 'SchemaDesigner']);
    case 'admin':
      return canAccess(user, 'adminUsers') || canAccess(user, 'adminAudit') || canAccess(user, 'adminSchemas');
    default:
      return false;
  }
}
~~~~

---

### 2. CREATE `src/app/access/SectionGuard.tsx`

New file. Write the content below exactly, every line, nothing changed. Expected length: **16 lines**.

~~~~tsx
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
~~~~

---

### 3. EDIT `src/app/routing/RouteConstants.ts`

This file already exists. Change only what is listed. Every "Find" text appears exactly once in the file; if it does not, stop and report it. Do the steps in order.

**Step 1.** Find this exact text:

~~~~ts
  sessionExpired: '/session-expired',
~~~~

Replace it with:

~~~~ts
  sessionExpired: '/session-expired',
  acceptInvitation: '/accept-invitation',
~~~~

---

### 4. REPLACE `src/app/routing/routes.tsx`

This file already exists. Replace its whole content with the content below, exactly, every line. Expected length: **122 lines**.

~~~~tsx
import { Navigate, Route, Routes } from 'react-router-dom';
import { AppRoutes } from './RouteConstants';
import { ProtectedRoute } from '@/app/guards/ProtectedRoute';
import { MainLayout } from '@/app/layouts/MainLayout';
import { AuthLayout } from '@/app/layouts/AuthLayout';
import { DashboardLayout } from '@/app/layouts/DashboardLayout';
import { ManagementLayout } from '@/app/layouts/ManagementLayout';
import { WorkbenchLayout } from '@/app/layouts/WorkbenchLayout';
import { LoginPage } from '@/modules/authentication/pages/LoginPage';
import { SessionExpiredPage } from '@/modules/authentication/pages/SessionExpiredPage';
import { AcceptInvitationPage } from '@/modules/authentication/pages/AcceptInvitationPage';
import { ForgotPasswordPage } from '@/modules/authentication/pages/ForgotPasswordPage';
import { ResetPasswordPage } from '@/modules/authentication/pages/ResetPasswordPage';
import { SectionGuard } from '@/app/access/SectionGuard';
import { DashboardPage } from '@/modules/dashboard/pages/DashboardPage';
import { DocumentInboxPageV2 as DocumentRepositoryPage } from '@/features/document-inbox/pages/DocumentInboxPageV2';
import { UploadPage } from '@/modules/upload/pages/UploadPage';
import { ProcessingStatusPage } from '@/modules/processing/pages/ProcessingStatusPage';
import { OcrViewerPage } from '@/modules/ocr/pages/OcrViewerPage';
import { ClassificationViewerPage } from '@/modules/classification/pages/ClassificationViewerPage';
import { ExtractionViewerPage } from '@/modules/extraction/pages/ExtractionViewerPage';
import { ReviewWorkbenchPage } from '@/modules/review/pages/ReviewWorkbenchPage';
import { ReviewWorkspacePage } from '@/features/review-workspace/pages/ReviewWorkspacePage';
import { ReviewQueuePage } from '@/features/review-workspace/pages/ReviewQueuePage';
import { EnterpriseReviewWorkspacePage } from '@/features/review-workspace/pages/EnterpriseReviewWorkspacePage';
import { ValidationResultPage } from '@/modules/validation/pages/ValidationResultPage';
import { WorkflowApprovalPage } from '@/modules/approvals/pages/WorkflowApprovalPage';
import { DocumentStatusPage } from '@/modules/document-repository/pages/DocumentStatusPage';
import { AnalyticsPage } from '@/modules/analytics/pages/AnalyticsPage';
import { IntegrationsPage } from '@/modules/integrations/pages/IntegrationsPage';
import { DeliveriesPage } from '@/modules/integrations/deliveries/DeliveriesPage';
import { EXPORTS_ENABLED } from '@/features/review-workspace/fieldReview/exportsFlag';
import { MonitorPage } from '@/modules/monitor/pages/MonitorPage';
import { AdminPage } from '@/modules/admin/pages/AdminPage';
import { NotFoundPage } from '@/shared/components/NotFoundPage';
import { UnauthorizedPage } from '@/shared/components/UnauthorizedPage';
import { PlaceholderPage } from '@/shared/components/PlaceholderPage';
import { DocumentWorkspacePage } from '@/modules/document-repository/pages/DocumentWorkspacePage';
import { SchemaCatalogPage, SchemaManagementGuard, SchemaPackageWorkspacePage } from '@/features/schema-management';

export function AppRoutesView() {
  return (
    <Routes>
      <Route element={<AuthLayout />}>
        <Route path={AppRoutes.login} element={<LoginPage />} />
        <Route path={AppRoutes.forgotPassword} element={<ForgotPasswordPage />} />
        <Route path={AppRoutes.resetPassword} element={<ResetPasswordPage />} />
        <Route path={AppRoutes.sessionExpired} element={<SessionExpiredPage />} />
        <Route path={AppRoutes.acceptInvitation} element={<AcceptInvitationPage />} />
      </Route>

      <Route element={<ProtectedRoute />}>
        <Route element={<MainLayout />}>
          <Route element={<DashboardLayout />}>
            <Route index element={<Navigate to={AppRoutes.dashboard} replace />} />
            <Route path={AppRoutes.dashboard} element={<DashboardPage />} />
            <Route element={<SectionGuard section="analytics" />}>
              <Route path={AppRoutes.analytics} element={<AnalyticsPage />} />
            </Route>
          </Route>

          <Route element={<ManagementLayout />}>
            <Route path={AppRoutes.upload} element={<Navigate to={AppRoutes.documentsUpload} replace />} />
            <Route path={AppRoutes.processingStatus} element={<Navigate to={AppRoutes.reviewQueue} replace />} />
            <Route path={AppRoutes.ocrViewer} element={<Navigate to={AppRoutes.processingOcr} replace />} />
            <Route path={AppRoutes.extractionViewer} element={<Navigate to={AppRoutes.processingExtraction} replace />} />
            <Route path={AppRoutes.documentsUpload} element={<UploadPage />} />
            <Route path={AppRoutes.documentsRepository} element={<DocumentRepositoryPage />} />
            <Route path={AppRoutes.documentWorkspace} element={<DocumentWorkspacePage />} />
            <Route path={AppRoutes.documentViewer} element={<DocumentWorkspacePage />} />
            <Route path={AppRoutes.documentStatus} element={<DocumentStatusPage />} />
            <Route path={AppRoutes.documentExtraction} element={<ExtractionViewerPage />} />
            <Route path={AppRoutes.documentReview} element={<ReviewWorkspacePage />} />
            <Route path={AppRoutes.documentAudit} element={<PlaceholderPage title="Audit" description="Audit is reserved for the next workflow work package." />} />
            <Route element={<SectionGuard section="integrations" />}>
              <Route path={AppRoutes.integrations} element={<IntegrationsPage />} />
              <Route path={AppRoutes.integrationsDeliveries} element={EXPORTS_ENABLED ? <DeliveriesPage /> : <Navigate to={AppRoutes.integrations} replace />} />
            </Route>
            <Route element={<SectionGuard section="monitor" />}>
              <Route path={AppRoutes.monitor} element={<MonitorPage />} />
            </Route>
            <Route element={<SectionGuard section="admin" />}>
              <Route path={AppRoutes.admin} element={<AdminPage />} />
            </Route>
            <Route element={<SchemaManagementGuard />}>
              <Route path={AppRoutes.adminSchemas} element={<SchemaCatalogPage />} />
              <Route path={AppRoutes.adminSchemaPackage} element={<SchemaPackageWorkspacePage />} />
            </Route>
            <Route path={AppRoutes.adminUsers} element={<Navigate to={AppRoutes.admin} replace />} />
            <Route path={AppRoutes.adminRoles} element={<Navigate to={AppRoutes.admin} replace />} />
            <Route path={AppRoutes.adminOrganizations} element={<PlaceholderPage title="Organizations" description="Organization administration is available from the administration screen." />} />
            <Route path={AppRoutes.adminAudit} element={<Navigate to={AppRoutes.admin} replace />} />
            <Route path={AppRoutes.adminSettings} element={<PlaceholderPage title="Settings" description="Application settings are available from the administration screen." />} />
          </Route>

          <Route element={<WorkbenchLayout />}>
            <Route path={AppRoutes.processingOcr} element={<OcrViewerPage />} />
            <Route path={AppRoutes.processingClassification} element={<Navigate to={AppRoutes.documentsRepository} replace />} />
            <Route path={AppRoutes.processingClassificationDocument} element={<ClassificationViewerPage />} />
            <Route path={AppRoutes.documentClassification} element={<ClassificationViewerPage />} />
            <Route path={AppRoutes.processingValidation} element={<ValidationResultPage />} />
            <Route path={AppRoutes.processingExtraction} element={<ExtractionViewerPage />} />
            <Route path={AppRoutes.processingExtractionDocument} element={<ExtractionViewerPage />} />
            <Route element={<SectionGuard section="review" />}>
              <Route path={AppRoutes.reviewQueue} element={<ProcessingStatusPage />} />
              <Route path={AppRoutes.reviewsQueue} element={<ReviewQueuePage />} />
              <Route path={AppRoutes.reviewsWorkspace} element={<EnterpriseReviewWorkspacePage />} />
              <Route path={AppRoutes.reviewWorkbench} element={<ReviewWorkbenchPage />} />
              <Route path={AppRoutes.reviewWorkbenchDocument} element={<ReviewWorkbenchPage />} />
              <Route path={AppRoutes.reviewApprovals} element={<WorkflowApprovalPage />} />
            </Route>
            <Route path={AppRoutes.unauthorized} element={<UnauthorizedPage />} />
          </Route>
        </Route>
      </Route>

      <Route path={AppRoutes.notFound} element={<NotFoundPage />} />
      <Route path={AppRoutes.serverError} element={<PlaceholderPage title="Server error" description="Server error handling is reserved for later phase implementation." />} />
      <Route path="*" element={<Navigate to={AppRoutes.notFound} replace />} />
    </Routes>
  );
}
~~~~

---

### 5. REPLACE `src/app/providers/SessionExpiryBridge.tsx`

This file already exists. Replace its whole content with the content below, exactly, every line. Expected length: **53 lines**.

~~~~tsx
import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { AppRoutes } from '@/app/routing/RouteConstants';
import { clearSession, refreshSession } from '@/services/auth.service';
import { readAuthToken } from '@/services/httpBase';
import { setUnauthorizedHandler } from '@/services/sessionExpiry';
import { clearAuthenticatedUser, setAuthenticatedUser } from '@/store/authSlice';
import { clearActiveTenant, setActiveTenant } from '@/store/tenantSlice';
import { useAppDispatch, useAppSelector } from '@/store/hooks';

/**
 * On a 401 while signed in: clear the session and go to the Session Expired page. Parallel 401s act once.
 * When a signed-in session starts (sign-in or a browser refresh), re-read the user from the server once so role and
 * permission changes made by an administrator apply; an expired token ends in the same 401 flow.
 */
export function SessionExpiryBridge() {
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const authenticated = useAppSelector((state) => state.auth.status === 'authenticated');

  useEffect(() => {
    if (!authenticated) {
      setUnauthorizedHandler(null);
      return undefined;
    }
    let handled = false;
    setUnauthorizedHandler(() => {
      if (handled) return;
      handled = true;
      clearSession();
      dispatch(clearAuthenticatedUser());
      dispatch(clearActiveTenant());
      navigate(AppRoutes.sessionExpired, { replace: true });
    });

    let cancelled = false;
    refreshSession()
      .then((session) => {
        // Ignore a late answer when the session ended meanwhile (a 401 elsewhere, or sign-out).
        if (cancelled || handled || !session || !readAuthToken()) return;
        dispatch(setAuthenticatedUser(session.user));
        dispatch(setActiveTenant(session.tenant));
      })
      .catch(() => undefined);

    return () => {
      cancelled = true;
      setUnauthorizedHandler(null);
    };
  }, [authenticated, dispatch, navigate]);

  return null;
}
~~~~

---

### 6. REPLACE `src/features/schema-management/guards/SchemaManagementGuard.tsx`

This file already exists. Replace its whole content with the content below, exactly, every line. Expected length: **23 lines**.

~~~~tsx
import { Outlet } from 'react-router-dom';
import { UnauthorizedPage } from '@/shared/components/UnauthorizedPage';
import { useAppSelector } from '@/store/hooks';
import { rolesOf } from '@/app/access/roleAccess';

const AUTHORIZED_ROLES = new Set(['TenantAdmin', 'SchemaDesigner']);

/** True when the role, or any of the roles, may manage schemas. */
export function hasSchemaManagementAccess(role?: string | readonly string[] | null) {
  if (role == null) return false;
  const roles = typeof role === 'string' ? [role] : role;
  return roles.some((item) => AUTHORIZED_ROLES.has(item));
}

export function SchemaManagementGuard() {
  const user = useAppSelector((state) => state.auth.user);

  if (!hasSchemaManagementAccess(rolesOf(user))) {
    return <UnauthorizedPage />;
  }

  return <Outlet />;
}
~~~~

---

### 7. REPLACE `src/shared/components/Navigation.tsx`

This file already exists. Replace its whole content with the content below, exactly, every line. Expected length: **142 lines**.

~~~~tsx
import { useEffect, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { AppRoutes } from '@/app/routing/RouteConstants';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { clearAuthenticatedUser } from '@/store/authSlice';
import { clearActiveTenant } from '@/store/tenantSlice';
import { signOut } from '@/services/auth.service';
import { canAccess, roleLabel, rolesOf } from '@/app/access/roleAccess';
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

  const roleText = rolesOf(user).map(roleLabel).join(', ');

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

      {can('integrations') ? (
        <>
          <h6>Connect</h6>
          <NavLink className="nav" to={AppRoutes.integrations}>
            <ReferenceIcon name="plug" />
            Integrations
          </NavLink>
        </>
      ) : null}

      {can('monitor') || can('analytics') || can('admin') ? <h6>Operate</h6> : null}
      {can('monitor') ? (
        <NavLink className="nav" to={AppRoutes.monitor}>
          <ReferenceIcon name="monitor" />
          Monitor
        </NavLink>
      ) : null}
      {can('analytics') ? (
        <NavLink className="nav" to={AppRoutes.analytics}>
          <ReferenceIcon name="analytics" />
          Analytics
        </NavLink>
      ) : null}
      {can('admin') ? (
        <NavLink className="nav" to={AppRoutes.admin}>
          <ReferenceIcon name="admin" />
          Administration
        </NavLink>
      ) : null}

      <div className="sp" />
      {user ? (
        <div className="who" aria-label="Signed-in user">
          <span className="who-user" title={user.email}>{user.userName}</span>
          <span className="who-role">{roleText}</span>
          <button type="button" className="btn sm who-signout" onClick={() => { void handleSignOut(); }} disabled={signingOut}>
            {signingOut ? 'Signing out...' : 'Sign out'}
          </button>
        </div>
      ) : null}
    </nav>
  );
}
~~~~

---

### 8. EDIT `src/modules/dashboard/pages/DashboardPage.tsx`

This file already exists. Change only what is listed. Every "Find" text appears exactly once in the file; if it does not, stop and report it. Do the steps in order.

**Step 1.** Find this exact text:

~~~~tsx
import { useNavigate } from 'react-router-dom';
~~~~

Replace it with:

~~~~tsx
import { useNavigate } from 'react-router-dom';
import { canAccess, type AccessUser } from '@/app/access/roleAccess';
~~~~

**Step 2.** Find this exact text:

~~~~tsx
  const userName = (useContext(ReactReduxContext)?.store.getState() as { auth?: { user?: { userName?: string } } } | undefined)?.auth?.user?.userName;
~~~~

Replace it with:

~~~~tsx
  const sessionUser = (useContext(ReactReduxContext)?.store.getState() as { auth?: { user?: (AccessUser & { userName?: string }) | null } } | undefined)?.auth?.user;
  const userName = sessionUser?.userName;
  // Review shortcuts only for users who can open the review queue.
  const showReview = canAccess(sessionUser ?? null, 'review');
~~~~

**Step 3.** Find this exact text:

~~~~tsx
                <Link to={AppRoutes.reviewsQueue} className="btn sm pri">Review</Link>
~~~~

Replace it with:

~~~~tsx
                {showReview ? <Link to={AppRoutes.reviewsQueue} className="btn sm pri">Review</Link> : null}
~~~~

---

### 9. EDIT `src/styles/reference.css`

This file already exists. Change only what is listed. Every "Find" text appears exactly once in the file; if it does not, stop and report it. Do the steps in order.

**Step 1.** Find this exact text:

~~~~css
  padding: 6px;
}
~~~~

Replace it with:

~~~~css
  padding: 6px;
}

.who-role {
  white-space: normal;
  line-height: 1.35;
}

.who-signout {
  align-self: flex-start;
  margin-top: 2px;
}
~~~~

---

When every file above is done, continue with Part 3.
