import { useState, useCallback, useEffect } from 'react';

import { API_BASE_URL, API_VERSION_PREFIX } from '@/services/apiRoutes';

const API_BASE = `${API_BASE_URL}${API_VERSION_PREFIX}`;

export interface IntegrationSource {
  id: string;
  name: string;
  sourceType: string;
  status: string;
  authMethod: string;
  credentialRef: string;
  credentialPath: string;
  configurationJson: string;
  notes: string;
  lastTestResult: string;
  lastTestedAtUtc: string | null;
  lastSyncAtUtc: string | null;
  totalDocumentsIngested: number;
  isEnabled: boolean;
  createdAtUtc: string;
  updatedAtUtc: string;
  version: number;
}

export interface CreateSourceRequest {
  name: string;
  sourceType: string;
  authMethod: string;
  credentialRef: string;
  credentialPath: string;
  configurationJson: string;
  notes?: string;
}

export interface UseIntegrationSourcesReturn {
  sources: IntegrationSource[];
  loading: boolean;
  error: string | null;
  refetch: () => Promise<void>;
  createSource: (data: CreateSourceRequest) => Promise<IntegrationSource>;
  updateSource: (id: string, data: Partial<CreateSourceRequest> & { version: number }) => Promise<IntegrationSource>;
  deleteSource: (id: string) => Promise<void>;
  testConnection: (id: string) => Promise<{ result: string; message?: string; errorDetails?: string }>;
}

export function useIntegrationSources(): UseIntegrationSourcesReturn {
  const [sources, setSources] = useState<IntegrationSource[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchSources = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch(`${API_BASE}/integrations/sources`);
      if (!response.ok) {
        throw new Error(`Failed to fetch sources: ${response.statusText}`);
      }
      const data: IntegrationSource[] = await response.json();
      setSources(data);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unknown error occurred';
      setError(message);
      console.error('Error fetching integration sources:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  // NOTE: Removed auto-fetch on component mount to avoid API errors when backend is not running.
  // Components can call refetch() manually when needed.
  // useEffect(() => {
  //   fetchSources();
  // }, [fetchSources]);

  const createSource = useCallback(async (data: CreateSourceRequest): Promise<IntegrationSource> => {
    setError(null);
    try {
      const response = await fetch(`${API_BASE}/integrations/sources`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData.error || `Failed to create source: ${response.statusText}`);
      }
      const newSource: IntegrationSource = await response.json();
      setSources((prev) => [...prev, newSource]);
      return newSource;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unknown error occurred';
      setError(message);
      throw err;
    }
  }, []);

  const updateSource = useCallback(
    async (id: string, data: Partial<CreateSourceRequest> & { version: number }): Promise<IntegrationSource> => {
      setError(null);
      try {
        const response = await fetch(`${API_BASE}/integrations/sources/${id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(data),
        });
        if (!response.ok) {
          const errData = await response.json().catch(() => ({}));
          throw new Error(errData.error || `Failed to update source: ${response.statusText}`);
        }
        const updated: IntegrationSource = await response.json();
        setSources((prev) => prev.map((s) => (s.id === id ? updated : s)));
        return updated;
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Unknown error occurred';
        setError(message);
        throw err;
      }
    },
    []
  );

  const deleteSource = useCallback(async (id: string): Promise<void> => {
    setError(null);
    try {
      const response = await fetch(`${API_BASE}/integrations/sources/${id}`, {
        method: 'DELETE',
      });
      if (!response.ok) {
        throw new Error(`Failed to delete source: ${response.statusText}`);
      }
      setSources((prev) => prev.filter((s) => s.id !== id));
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unknown error occurred';
      setError(message);
      throw err;
    }
  }, []);

  const testConnection = useCallback(
    async (id: string): Promise<{ result: string; message?: string; errorDetails?: string }> => {
      setError(null);
      try {
        const response = await fetch(`${API_BASE}/integrations/sources/${id}/test-connection`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
        });
        if (!response.ok) {
          throw new Error(`Test failed: ${response.statusText}`);
        }
        return await response.json();
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Unknown error occurred';
        setError(message);
        throw err;
      }
    },
    []
  );

  return {
    sources,
    loading,
    error,
    refetch: fetchSources,
    createSource,
    updateSource,
    deleteSource,
    testConnection,
  };
}
