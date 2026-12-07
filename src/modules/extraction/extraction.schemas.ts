import { z } from 'zod';

const regionSchema = z.object({
  pageNumber: z.coerce.number().optional(),
  x: z.coerce.number().optional(),
  y: z.coerce.number().optional(),
  width: z.coerce.number().optional(),
  height: z.coerce.number().optional(),
  points: z.array(z.object({ x: z.coerce.number(), y: z.coerce.number() })).optional(),
}).passthrough();

export const extractedFieldSchema = z.object({
  fieldName: z.string(),
  fieldValue: z.union([z.string(), z.number(), z.null()]).transform((value) => (value === null ? '' : String(value))),
  confidence: z.coerce.number(),
  pageNumber: z.coerce.number(),
  source: z.string(),
  validationStatus: z.string(),
  boundingBoxReference: z.string().optional(),
  locationMetadata: regionSchema.nullish(),
  boundingBox: regionSchema.nullish(),
  polygon: z.array(z.object({ x: z.coerce.number(), y: z.coerce.number() })).nullish(),
  // Where review places the field: schema path and, inside a table, its 1-based row. Lets the document view show the same table rows.
  schemaPath: z.string().nullish(),
  rowIndex: z.coerce.number().nullish(),
});

export const documentExtractionSchema = z.object({
  documentId: z.string(),
  documentName: z.string(),
  documentType: z.string(),
  documentStatus: z.string(),
  currentStage: z.string(),
  progress: z.coerce.number(),
  overallConfidence: z.coerce.number(),
  extractedAt: z.string(),
  extractionEngine: z.string(),
  extractionVersion: z.string(),
  coordinateUnit: z.enum(['points', 'normalized']).optional(),
  fields: z.array(extractedFieldSchema),
});

export type DocumentExtractionResponse = z.infer<typeof documentExtractionSchema>;
export type ExtractedFieldResponse = z.infer<typeof extractedFieldSchema>;
