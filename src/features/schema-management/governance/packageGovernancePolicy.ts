export type AllowedActionModel = 'create' | 'edit' | 'delete' | 'save' | 'archive' | 'restore' | 'export' | 'import' | 'duplicate' | 'view' | 'enable' | 'disable' | 'reset';

export type PackagePermissionResponse = {
  canEdit: boolean;
  allowedActions: AllowedActionModel[];
};

export type GovernanceBannerModel = {
  label: string;
  message: string;
};

export type GovernanceTooltipModel = {
  action: AllowedActionModel;
  message: string;
};

export type GovernanceStateModel = {
  canEdit: boolean;
  allowedActions: AllowedActionModel[];
  banners: GovernanceBannerModel[];
  tooltips: GovernanceTooltipModel[];
};

export type PackageGovernancePolicyModel = GovernanceStateModel & {
  isEditable: boolean;
  isActionAllowed(action: AllowedActionModel): boolean;
};

export function getPackageGovernancePolicy(response: PackagePermissionResponse): PackageGovernancePolicyModel {
  const allowedActions = [...response.allowedActions];
  const banners: GovernanceBannerModel[] = [];
  const tooltips: GovernanceTooltipModel[] = [];

  if (response.canEdit) {
    banners.push({ label: 'System Package Banner', message: 'System Package · Governance Controlled Package' });
    tooltips.push({ action: 'duplicate', message: 'Duplicate Allowed By Governance Policy' });
  } else {
    banners.push({ label: 'Archived Package Banner', message: 'Archived Package · Read Only · Editing Disabled By Server Policy' });
    tooltips.push({ action: 'edit', message: 'Editing Disabled By Server Policy' });
    tooltips.push({ action: 'save', message: 'Action Restricted By Governance Policy' });
    tooltips.push({ action: 'delete', message: 'Delete Permission Not Granted' });
    tooltips.push({ action: 'duplicate', message: 'Duplicate Restricted By Governance Policy' });
  }

  return {
    canEdit: response.canEdit,
    allowedActions,
    banners,
    tooltips,
    isEditable: response.canEdit,
    isActionAllowed(action) {
      return allowedActions.includes(action);
    },
  };
}
