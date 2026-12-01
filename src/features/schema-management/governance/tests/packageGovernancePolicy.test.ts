import { describe, expect, it } from 'vitest';
import { getPackageGovernancePolicy } from '../packageGovernancePolicy';

describe('package governance policy', () => {
  it('maps duplicate governance guidance and allowed actions from the server contract', () => {
    const policy = getPackageGovernancePolicy({ canEdit: true, allowedActions: ['duplicate', 'edit', 'save'] });
    expect(policy.isEditable).toBe(true);
    expect(policy.isActionAllowed('duplicate')).toBe(true);
    expect(policy.tooltips.some((tooltip) => tooltip.action === 'duplicate')).toBe(true);
  });
});
