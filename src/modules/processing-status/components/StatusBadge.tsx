import { Badge } from '@/shared/components/SyncfusionWrappers';
import type { ProcessingStatusRecord } from '../types';

const STATUS_TONE: Record<ProcessingStatusRecord['status'], 'neutral' | 'success' | 'warning' | 'danger' | 'brand'> = {
  Queued: 'warning',
  Processing: 'brand',
  Completed: 'success',
  Failed: 'danger',
  'Review Required': 'warning',
  ReviewRequired: 'warning',
  Uploaded: 'neutral',
};

export function StatusBadge({ status }: { status: ProcessingStatusRecord['status'] }) {
  return <Badge tone={STATUS_TONE[status]}>{status}</Badge>;
}
