export type PackageStateModel = 'Enabled' | 'Disabled';
export type PackageConflictModel = { message: string; detail?: string };
export type PackageValidationError = { fieldName?: string; message: string };
export type PackageReloadResponse<T> = { definition: T; packageState: PackageStateModel; serverErrors: PackageValidationError[]; conflicts: PackageConflictModel[] };
export type PackageManagementResponse<T> = PackageReloadResponse<T>;
export type PackageManagementRequest<T> = { packageId: string; definition: T; packageState: PackageStateModel };

export function enabledState<T>(definition: T): PackageReloadResponse<T> {
  return { definition, packageState: 'Enabled', serverErrors: [], conflicts: [] };
}

export function disabledState<T>(definition: T): PackageReloadResponse<T> {
  return { definition, packageState: 'Disabled', serverErrors: [], conflicts: [] };
}

export function keepDraftOnFailure<T>(current: T, response: PackageReloadResponse<T>): T {
  return response.serverErrors.length > 0 || response.conflicts.length > 0 ? current : response.definition;
}
