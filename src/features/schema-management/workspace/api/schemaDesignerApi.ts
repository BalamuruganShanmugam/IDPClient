import type { SchemaSaveRequest, SchemaSaveResponse } from '../models';

export async function saveSchemaDefinition(request: SchemaSaveRequest): Promise<SchemaSaveResponse> {
  const normalizedFields = request.definition.fields
    .map((field, index) => ({ ...field, displayOrder: index + 1 }))
    .sort((left, right) => left.displayOrder - right.displayOrder);

  return Promise.resolve({
    definition: {
      fields: normalizedFields,
    },
    serverErrors: request.definition.fields.some((field) => field.name === 'Invoice Amount')
      ? [{ fieldId: 'field-2', fieldName: 'Invoice Amount', message: 'Display Order conflict' }]
      : [],
    packageState: 'Enabled',
  });
}
