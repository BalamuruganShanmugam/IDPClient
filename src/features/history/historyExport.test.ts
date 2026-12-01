import { afterEach, describe, expect, it, vi } from 'vitest';
import { exportHistoryCsv, exportHistoryJson } from './services/historyApi';
import type { DocumentHistoryEvent } from './types/HistoryModels';

const readText = (blob: Blob) => new Promise<string>((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(String(reader.result));
  reader.onerror = () => reject(reader.error);
  reader.readAsText(blob);
});

const events = [
  { documentId: 'D1', eventType: 'DocumentViewed', category: 'UserAction', performedBy: 'Ann', description: 'Viewed, "quoted"', timestamp: '2026-10-30T17:16:00Z', source: 'UI' },
] as DocumentHistoryEvent[];

describe('history export', () => {
  afterEach(() => vi.restoreAllMocks());

  function capture() {
    let blob: Blob | undefined;
    let name = '';
    // jsdom does not implement these, so define them for the test.
    URL.createObjectURL = vi.fn((b: Blob | MediaSource) => { blob = b as Blob; return 'blob:x'; });
    URL.revokeObjectURL = vi.fn();
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) { name = this.download; });
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);
    return { get: () => ({ blob, name }), fetchSpy };
  }

  it('exports the shown events as CSV without calling the server', async () => {
    const c = capture();
    exportHistoryCsv('D1', {}, events);
    const { blob, name } = c.get();
    expect(name).toBe('D1-history.csv');
    const text = await readText(blob!);
    expect(text).toContain('Event,Category,Description');
    expect(text).toContain('"Viewed, ""quoted"""');
    expect(c.fetchSpy).not.toHaveBeenCalled();
  });

  it('exports the shown events as JSON', async () => {
    const c = capture();
    exportHistoryJson('D1', {}, events);
    const { blob, name } = c.get();
    expect(name).toBe('D1-history.json');
    expect(JSON.parse(await readText(blob!))).toHaveLength(1);
  });
});
