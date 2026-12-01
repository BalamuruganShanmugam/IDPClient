import { z } from 'zod';

export const processingStatusStageSchema = z.object({
  key: z.string(),
  label: z.string(),
  state: z.enum(['completed', 'active', 'pending', 'failed']),
  updatedAt: z.string().optional(),
  message: z.string().optional(),
  route: z.string().optional(),
});

export const processingStatusMetricsSchema = z.object({
  ocrConfidence: z.number(),
  classificationConfidence: z.number(),
  extractionConfidence: z.number(),
  validationStatus: z.enum(['Passed', 'Warning', 'Failed']),
});

export const processingStatusRecordSchema = z.object({
  documentId: z.string(),
  documentName: z.string(),
  currentStage: z.string(),
  // ISSUE-001 (S-004R contract normalization): the API emits canonical compact spellings
  // (e.g. ReviewRequired). 'Review Required' here rejected valid payloads with "Invalid enum value".
  status: z.enum(['Queued', 'Processing', 'Completed', 'Failed', 'ReviewRequired', 'Review Required'])
    .transform((v) => (v === 'Review Required' ? 'ReviewRequired' : v)),
  progress: z.number(),
  confidence: z.number(),
  startTime: z.string(),
  lastUpdated: z.string(),
  durationLabel: z.string(),
  messages: z.array(z.string()),
  stages: z.array(processingStatusStageSchema),
  metrics: processingStatusMetricsSchema,
});

export type ProcessingStatusRecordDto = z.infer<typeof processingStatusRecordSchema>;
