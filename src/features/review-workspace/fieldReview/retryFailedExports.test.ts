import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/services/apiClient', () => ({ requestJson: vi.fn() }));

import { requestJson } from '@/services/apiClient';
import { retryFailedExportsForDocument } from './exportsApi';

const requested = vi.mocked(requestJson);
const item = (id: string, destinationName: string, status: string) => ({ id, documentId: 'd1', destinationName, status, attempts: 3, createdOn: '', updatedOn: '' });

describe('Retry Export for one document', () => {
  beforeEach(() => { requested.mockReset(); });

  it('retries each destination whose latest export failed permanently, and leaves automatic retries alone', async () => {
    requested.mockImplementation(async (url: string) => {
      if (url.includes('/retry')) return { status: 'Queued', attempt: 4 };
      // Newest first: ERP's latest failed for good (an older success does not count), SFTP is still retrying, DB was exported.
      return { items: [item('e1', 'ERP', 'FailedPermanent'), item('e2', 'SFTP', 'Failed'), item('e3', 'DB', 'Exported'), item('e0', 'ERP', 'Exported')], total: 4, page: 1, pageSize: 100 };
    });

    const result = await retryFailedExportsForDocument('d1');

    expect(result).toEqual({ retried: 1, stillRetrying: 1 });
    const calls = requested.mock.calls.map((c) => c[0] as string);
    expect(calls[0]).toContain('documentId=d1');
    expect(calls.filter((u) => u.includes('/retry'))).toHaveLength(1);
    expect(calls.some((u) => u.includes('e1') && u.includes('/retry'))).toBe(true);
  });
});
