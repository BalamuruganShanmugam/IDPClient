import { getPackageGovernancePolicy } from '../../governance/packageGovernancePolicy';
import type { WorkspaceModel } from '../models';

export function GovernanceSummaryPanel({ workspace }: { workspace: WorkspaceModel }) {
  const policy = getPackageGovernancePolicy(workspace.permissions);
  return (
    <section aria-label="Governance Summary">
      <h2>Governance Summary</h2>
      <p><b>Package Source:</b> {workspace.source}</p>
      <p><b>Editable State:</b> {policy.isEditable ? 'Editable' : 'Read Only'}</p>
      <p><b>Allowed Actions:</b> {policy.allowedActions.join(', ') || 'None'}</p>
      <p><b>Governance Status:</b> {workspace.readOnly ? 'Read Only' : 'Governed'}</p>
      <p><b>Restriction Summary:</b> {workspace.conflictDetected ? 'Conflict detected, reload recommended.' : 'No governance restrictions reported.'}</p>
    </section>
  );
}
