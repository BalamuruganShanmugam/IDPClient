import { z } from 'zod';

export const documentClassificationSchema = z.object({
  documentId: z.string(),
  documentName: z.string(),
  documentType: z.string(),
  confidence: z.number(),
  classificationModel: z.string(),
  classificationVersion: z.string(),
  classificationStatus: z.string(),
  classifiedAt: z.string(),
  allowOverride: z.boolean(),
  candidateClasses: z.array(z.string()),
});

export type DocumentClassificationDto = z.infer<typeof documentClassificationSchema>;
