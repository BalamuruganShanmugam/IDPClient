import { afterEach, describe, expect, it, vi } from 'vitest';
import { fetchAnalyticsSummary, fetchCorrections, fetchSources, fetchTimeseries } from './analytics.service';
import { downloadErrorLogCsv, fetchErrorLog, fetchMonitorOverview, fetchPipeline } from './monitor.service';

function mockFetch(body: unknown, init: { status?: number; headers?: Record<string, string> } = {}) {
  const spy = vi.fn(async () => new Response(typeof body === 'string' ? body : JSON.stringify(body), {
    status: init.status ?? 200,
    headers: { 'Content-Type': 'application/json', ...(init.headers ?? {}) },
  }));
  vi.stubGlobal('fetch', spy);
  return spy;
}

const calledUrl = (spy: ReturnType<typeof mockFetch>) => String((spy.mock.calls[0] as unknown[])[0]);

afterEach(() => vi.unstubAllGlobals());

describe('S-011 analytics service', () => {
  it('asks for the summary of the chosen range', async () => {
    const spy = mockFetch({ stpRate: null, documentsToday: 3 });
    const summary = await fetchAnalyticsSummary('30d');
    expect(calledUrl(spy)).toMatch(/\/api\/v1\/analytics\/summary\?range=30d$/);
    expect(summary.stpRate).toBeNull();
  });

  it('builds the timeseries, corrections and sources queries', async () => {
    let spy = mockFetch({ points: [] });
    await fetchTimeseries('throughput', '6h', 'hour');
    expect(calledUrl(spy)).toMatch(/analytics\/timeseries\?metric=throughput&range=6h&interval=hour$/);

    spy = mockFetch({ points: [] });
    await fetchTimeseries('documents', '7d');
    expect(calledUrl(spy)).toMatch(/analytics\/timeseries\?metric=documents&range=7d$/);

    spy = mockFetch([]);
    await fetchCorrections('7d');
    expect(calledUrl(spy)).toMatch(/analytics\/corrections\?range=7d&top=5$/);

    spy = mockFetch([]);
    await fetchSources('30d');
    expect(calledUrl(spy)).toMatch(/analytics\/sources\?range=30d$/);
  });

  it('shows the server ProblemDetails text on 422', async () => {
    mockFetch({ title: 'The query values are not valid.', detail: "range '1y' is not supported." }, { status: 422 });
    await expect(fetchAnalyticsSummary('1y' as '7d')).rejects.toThrow("range '1y' is not supported.");
  });
});

describe('S-011 monitor service', () => {
  it('calls the pipeline and overview endpoints', async () => {
    let spy = mockFetch([{ stage: 'Ingest', count: 1 }]);
    expect(await fetchPipeline()).toEqual([{ stage: 'Ingest', count: 1 }]);
    expect(calledUrl(spy)).toMatch(/\/api\/v1\/monitor\/pipeline$/);
    spy = mockFetch({ rows: [], generatedAt: '2026-11-26T12:00:00Z' });
    await fetchMonitorOverview();
    expect(calledUrl(spy)).toMatch(/\/api\/v1\/monitor\/overview$/);
  });

  it('sends only the filters that are set', async () => {
    const spy = mockFetch({ items: [], total: 0, page: 1, pageSize: 25 });
    await fetchErrorLog({ q: 'abc', level: '', schema: 'Invoice Processing', page: 2, pageSize: 25 });
    expect(calledUrl(spy)).toMatch(/monitor\/errors\?q=abc&schema=Invoice\+Processing&page=2&pageSize=25$/);
  });

  it('downloads the CSV and reports truncation', async () => {
    const spy = mockFetch('Date,Transaction ID\r\n', { headers: { 'Content-Type': 'text/csv', 'X-Truncated': 'true', 'X-Total-Count': '12000' } });
    const csv = await downloadErrorLogCsv({ level: 'Error' });
    expect(calledUrl(spy)).toMatch(/monitor\/errors\?level=Error&format=csv$/);
    expect(csv.truncated).toBe(true);
    expect(csv.total).toBe(12000);
    expect(await csv.blob.text()).toContain('Transaction ID');
  });

  it('throws the server message when the CSV export is refused', async () => {
    mockFetch({ title: 'Forbidden', detail: 'The caller lacks the Analytics.Read permission required for monitoring and analytics.' }, { status: 403 });
    await expect(downloadErrorLogCsv({})).rejects.toThrow('Analytics.Read');
  });
});
