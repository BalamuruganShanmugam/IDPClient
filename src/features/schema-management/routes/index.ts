export const schemaManagementRoutePaths = {
  schemaCatalog: '/admin/schemas',
  schemaPackageWorkspace: '/admin/schemas/:packageId',
} as const;

export function buildSchemaPackageWorkspaceRoute(packageId: string) {
  return `/admin/schemas/${packageId}`;
}
