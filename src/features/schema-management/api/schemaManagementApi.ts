export type SchemaPackageSummary = {
  packageId: string;
  documentType: string;
  schemaName: string;
  schemaVersion: string;
  enabled: boolean;
};

export type SchemaPackageDetails = SchemaPackageSummary & {
  packageVersion: string;
};

export async function listSchemaPackages(): Promise<SchemaPackageSummary[]> {
  throw new Error('Schema package APIs are not implemented yet.');
}

export async function getSchemaPackage(packageId: string): Promise<SchemaPackageDetails> {
  throw new Error(`Schema package APIs are not implemented yet for ${packageId}.`);
}
