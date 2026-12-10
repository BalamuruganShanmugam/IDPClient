// S-011 React Query hooks for Home, Monitor and Analytics. Each card loads on its own, so one failure never hides the page.
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import {
  fetchAnalyticsSummary, fetchCorrections, fetchSources, fetchTimeseries,
  type AnalyticsRange, type TimeseriesMetric, type TimeseriesRange,
} from '@/services/analytics.service';
import { fetchErrorLog, fetchMonitorOverview, fetchPipeline, fetchTransactions, type ErrorLogFilter, type TransactionFilter } from '@/services/monitor.service';

/** Monitor > Overview refresh (R6.6). */
export const MONITOR_REFRESH_MS = 30_000;

export const monitoringKeys = {
  all: ['monitoring'] as const,
  summary: (range: AnalyticsRange) => ['monitoring', 'summary', range] as const,
  timeseries: (metric: TimeseriesMetric, range: TimeseriesRange) => ['monitoring', 'timeseries', metric, range] as const,
  corrections: (range: AnalyticsRange) => ['monitoring', 'corrections', range] as const,
  sources: (range: AnalyticsRange) => ['monitoring', 'sources', range] as const,
  pipeline: ['monitoring', 'pipeline'] as const,
  overview: ['monitoring', 'overview'] as const,
  errors: (filter: ErrorLogFilter) => ['monitoring', 'errors', filter] as const,
};

export function useAnalyticsSummary(range: AnalyticsRange = '7d', enabled = true) {
  return useQuery({ queryKey: monitoringKeys.summary(range), queryFn: () => fetchAnalyticsSummary(range), enabled, retry: false });
}

export function useTimeseries(metric: TimeseriesMetric, range: TimeseriesRange, options: { refetchInterval?: number; enabled?: boolean } = {}) {
  return useQuery({
    queryKey: monitoringKeys.timeseries(metric, range),
    queryFn: () => fetchTimeseries(metric, range),
    refetchInterval: options.refetchInterval,
    enabled: options.enabled ?? true,
    retry: false,
  });
}

export function useCorrections(range: AnalyticsRange) {
  return useQuery({ queryKey: monitoringKeys.corrections(range), queryFn: () => fetchCorrections(range), retry: false });
}

export function useSources(range: AnalyticsRange) {
  return useQuery({ queryKey: monitoringKeys.sources(range), queryFn: () => fetchSources(range), retry: false });
}

export function usePipeline(enabled = true) {
  return useQuery({ queryKey: monitoringKeys.pipeline, queryFn: fetchPipeline, enabled, refetchInterval: MONITOR_REFRESH_MS, retry: false });
}

export function useMonitorOverview() {
  return useQuery({ queryKey: monitoringKeys.overview, queryFn: fetchMonitorOverview, refetchInterval: MONITOR_REFRESH_MS, retry: false });
}

export function useErrorLog(filter: ErrorLogFilter) {
  return useQuery({ queryKey: monitoringKeys.errors(filter), queryFn: () => fetchErrorLog(filter), placeholderData: keepPreviousData, retry: false });
}

export function useTransactions(filter: TransactionFilter) {
  return useQuery({ queryKey: ['monitoring', 'transactions', filter] as const, queryFn: () => fetchTransactions(filter), refetchInterval: 5_000, placeholderData: keepPreviousData, retry: false });
}
