// Which Home sections the signed-in user sees. Built on canAccess, so every role and every permission of the user counts:
// a user with several roles sees the sections of all of them. The server enforces the matching API rules.
import { canAccess, rolesOf, type AccessUser } from '@/app/access/roleAccess';

export type DashboardSection = 'kpis' | 'upload' | 'pipeline' | 'attention' | 'documentsPerDay' | 'schemas';

const ALL_EXISTING: readonly DashboardSection[] = ['kpis', 'upload', 'pipeline', 'attention', 'documentsPerDay'];

/** Roles that submit documents (upload and the KPI row). */
const SUBMITTERS = ['TenantAdmin', 'DocumentProcessor'];
/** Roles that oversee throughput (KPI row and documents per day). */
const SUPERVISORS = ['TenantAdmin', 'ProcessingSupervisor'];

export function dashboardSections(user: AccessUser | null | undefined): Set<DashboardSection> {
  // Outside the signed-in shell (isolated component tests) there is no user: show every existing section.
  if (!user) return new Set(ALL_EXISTING);
  const roles = rolesOf(user);
  const any = (list: string[]) => roles.some((role) => list.includes(role));
  const sections = new Set<DashboardSection>();
  if (any(SUBMITTERS) || any(SUPERVISORS)) sections.add('kpis');
  if (any(SUBMITTERS)) sections.add('upload');
  if (any(SUBMITTERS) || any(SUPERVISORS) || canAccess(user, 'adminSchemas')) sections.add('pipeline');
  if (canAccess(user, 'review')) sections.add('attention');
  if (any(SUPERVISORS)) sections.add('documentsPerDay');
  if (canAccess(user, 'adminSchemas')) sections.add('schemas');
  return sections;
}
