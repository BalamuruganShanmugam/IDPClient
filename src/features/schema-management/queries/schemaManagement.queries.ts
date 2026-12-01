import { useQuery } from '@tanstack/react-query';
import { getSchemaPackage, listSchemaPackages } from '../api/schemaManagementApi';

export const schemaManagementQueryKeys = {
  all: ['schema-management'] as const,
  packages: () => [...schemaManagementQueryKeys.all, 'packages'] as const,
  package: (packageId: string) => [...schemaManagementQueryKeys.all, 'packages', packageId] as const,
};

export function useSchemaPackagesQuery() {
  return useQuery({
    queryKey: schemaManagementQueryKeys.packages(),
    queryFn: () => listSchemaPackages(),
    enabled: false,
    retry: false,
  });
}

export function useSchemaPackageQuery(packageId: string) {
  return useQuery({
    queryKey: schemaManagementQueryKeys.package(packageId),
    queryFn: () => getSchemaPackage(packageId),
    enabled: false,
    retry: false,
  });
}
