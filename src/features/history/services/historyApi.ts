import { API_ENDPOINTS } from '@/services/apiRoutes';
import { requestJson } from '@/services/apiClient';
import type { DocumentHistoryEvent, HistoryFilterState } from '../types/HistoryModels';
import { historyToCsv, normalizeHistoryEvent, saveBlob, sortNewestFirst } from '../utils/historyUtils';

function toQuery(filters: Partial<HistoryFilterState>) {
  const p = new URLSearchParams();
  if (filters.category) p.set('category', filters.category);
  if (filters.performedBy) p.set('performedBy', filters.performedBy);
  if (filters.eventType) p.set('eventType', filters.eventType);
  if (filters.from) p.set('from', filters.from);
  if (filters.to) p.set('to', filters.to);
  const s = p.toString();
  return s ? `?${s}` : '';
}

export async function getDocumentHistory(documentId: string, filters: Partial<HistoryFilterState> = {}): Promise<DocumentHistoryEvent[]> {
  const response = await requestJson<unknown>(`${API_ENDPOINTS.documents.history(documentId)}${toQuery(filters)}`);
  const payload = (response as { data?: unknown })?.data ?? response;
  const items = Array.isArray(payload) ? payload : (payload as { items?: unknown[] })?.items;
  if (!Array.isArray(items)) throw new Error('Unexpected history response');
  return sortNewestFirst(items.map((item, i) => normalizeHistoryEvent(item, documentId, i)));
}

/** Exports are always built from the events the panel shows, so the file matches what the user filtered. */
function exportHistory(documentId: string, format: 'csv' | 'json', loaded: DocumentHistoryEvent[]) {
  const name = `${documentId}-history.${format}`;
  saveBlob(name, new Blob(
    [format === 'csv' ? `\uFEFF${historyToCsv(loaded)}` : JSON.stringify(loaded, null, 2)],
    { type: format === 'csv' ? 'text/csv;charset=utf-8;' : 'application/json;charset=utf-8;' },
  ));
}

export const exportHistoryCsv = (id: string, _filters: Partial<HistoryFilterState>, loaded: DocumentHistoryEvent[]) => exportHistory(id, 'csv', loaded);
export const exportHistoryJson = (id: string, _filters: Partial<HistoryFilterState>, loaded: DocumentHistoryEvent[]) => exportHistory(id, 'json', loaded);
