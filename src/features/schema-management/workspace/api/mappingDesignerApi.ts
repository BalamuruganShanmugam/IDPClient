import type { MappingSaveRequest, MappingSaveResponse } from '../models';

export async function saveMappingDefinition(request: MappingSaveRequest): Promise<MappingSaveResponse> {
  const normalizedMappings = request.definition.mappings.map((mapping, index) => ({ ...mapping, displayOrder: index + 1 }));

  return Promise.resolve({
    definition: {
      ...request.definition,
      mappings: normalizedMappings,
    },
    serverWarnings: request.definition.mappings.some((mapping) => mapping.destinationField === 'DocumentNumber')
      ? [{ fieldName: 'DocumentNumber', message: 'Field mapping overlap' }]
      : [],
    serverErrors: request.definition.mappings.some((mapping) => mapping.destinationField === 'DocumentNumber')
      ? [{ fieldName: 'DocumentNumber', message: 'Duplicate Mapping' }]
      : [],
    packageState: 'Enabled',
  });
}
