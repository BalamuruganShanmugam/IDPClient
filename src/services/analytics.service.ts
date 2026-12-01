// S-011 Home and Analytics metrics (server ST-011). Rates are 0-100 with one decimal, or null when the period has no data.
import { requestJson } from './apiClient';
import { API_ENDPOINTS } from './apiRoutes';

export type AnalyticsRange = '7d' | '30d';
export type TimeseriesRange = '6h' | AnalyticsRange;
export type TimeseriesMetric = 'documents' | 'stp' | 'throughput' | 'queue' | 'duration';

export type AnalyticsSummary = {
  range: AnalyticsRange;
  documentsToday: number;
  documentsYesterday: number;
  stpRate: number | null;
  stpRatePrevious: number | null;
  waitingForReview: number;
  estimatedReviewMinutes: number;
  averageTimeToCompleteSeconds: number | null;
  averageTimeToCompleteSecondsPrevious: number | null;
  classifierAccuracy: number | null;
  fieldAccuracy: number | null;
  documentsWithoutCorrections: number | null;
  generatedAt: string;
};

export type TimePoint = { bucket: string; value: number };
export type Timeseries = { metric: TimeseriesMetric; range: TimeseriesRange; interval: 'hour' | 'day'; points: TimePoint[] };
export type FieldCorrection = { fieldName: string; displayName: string; correctedCount: number; reviewCount: number; share: number | null };
export type SourceShare = { source: string; count: number; share: number | null };

function query(path: string, params: Record<string, string | number | undefined>) {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== '') search.set(key, String(value));
  });
  const text = search.toString();
  return text ? `${path}?${text}` : path;
}

export function fetchAnalyticsSummary(range: AnalyticsRange = '7d') {
  return requestJson<AnalyticsSummary>(query(API_ENDPOINTS.analytics.summary, { range }));
}

export function fetchTimeseries(metric: TimeseriesMetric, range: TimeseriesRange, interval?: 'hour' | 'day') {
  return requestJson<Timeseries>(query(API_ENDPOINTS.analytics.timeseries, { metric, range, interval }));
}

export function fetchCorrections(range: AnalyticsRange, top = 5) {
  return requestJson<FieldCorrection[]>(query(API_ENDPOINTS.analytics.corrections, { range, top }));
}

export function fetchSources(range: AnalyticsRange) {
  return requestJson<SourceShare[]>(query(API_ENDPOINTS.analytics.sources, { range }));
}

export { query as buildQuery };
