import { Badge } from '@/shared/components/SyncfusionWrappers';
import type { RepositoryDocumentStatus } from '../types';

const toneByStatus: Record<RepositoryDocumentStatus, 'neutral' | 'success' | 'warning' | 'danger' | 'brand'> = {
  Completed: 'success',
  Uploaded: 'brand',
  Queued: 'warning',
  Processing: 'brand',
  Failed: 'danger',
  'Review Required': 'warning',
  ReviewRequired: 'warning',
};

export function StatusBadge({ status }: { status: RepositoryDocumentStatus }) {
  return <Badge tone={toneByStatus[status] ?? 'neutral'}>{status}</Badge>;
}
