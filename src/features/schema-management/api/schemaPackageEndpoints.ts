import { API_VERSION_PREFIX } from '@/services/apiRoutes';

// Client-side statement of the schema package REST contract, taken from the server team's endpoint summary.
const base = `${API_VERSION_PREFIX}/schema-packages`;

export const schemaPackageEndpoints = {
  collection: base,
  detail: (packageId: string) => `${base}/${encodeURIComponent(packageId)}`,
  enable: (packageId: string) => `${base}/${encodeURIComponent(packageId)}/enable`,
  disable: (packageId: string) => `${base}/${encodeURIComponent(packageId)}/disable`,
  duplicate: (packageId: string) => `${base}/${encodeURIComponent(packageId)}/duplicate`,
  validate: (packageId: string) => `${base}/${encodeURIComponent(packageId)}/validate`,
  artifact: (packageId: string, kind: string) => `${base}/${encodeURIComponent(packageId)}/${kind}`,
  reset: (packageId: string) => `${base}/${encodeURIComponent(packageId)}/reset`,
  schemaImpact: (packageId: string) => `${base}/${encodeURIComponent(packageId)}/schema/impact`,
  reprocessing: `${base}/reprocessing`,
  usage: (packageId: string) => `${base}/${encodeURIComponent(packageId)}/usage`,
  restore: (packageId: string) => `${base}/${encodeURIComponent(packageId)}/restore`,
  export: (packageId: string) => `${base}/${encodeURIComponent(packageId)}/export`,
  exportDownload: (packageId: string) => `${base}/${encodeURIComponent(packageId)}/export/download`,
  importValidate: `${base}/import/validate`,
  import: `${base}/import`,
} as const;
