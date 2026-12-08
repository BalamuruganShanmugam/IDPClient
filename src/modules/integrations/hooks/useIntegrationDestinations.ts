import { useState, useCallback, useEffect } from 'react';

import { API_BASE_URL, API_VERSION_PREFIX } from '@/services/apiRoutes';

const API_BASE = `${API_BASE_URL}${API_VERSION_PREFIX}`;

export interface IntegrationDestination {
  id: string;
  name: string;
  destinationType: string;
  status: string;
  authMethod: string;
  credentialRef: string;
  credentialPath: string;
  configurationJson: string;
  deliveryMode: string;
  notes: string;
  lastTestResult: string;
  lastTestedAtUtc: string | null;
  lastDeliveryAtUtc: string | null;
  totalDocumentsDelivered: number;
  totalDeliveryFailures: number;
  isEnabled: boolean;
  createdAtUtc: string;
  updatedAtUtc: string;
  version: number;
}

export interface CreateDestinationRequest {
  name: string;
  destinationType: string;
  authMethod: string;
  credentialRef: string;
  credentialPath: string;
  configurationJson: string;
  deliveryMode: string;
  notes?: string;
  isEnabled?: boolean;
  /** Database: structure changes confirmed in the wizard, applied by the server before the destination is saved. */
  databaseChanges?: import('../destinations/databaseTables').DatabaseSchemaChange[];
}

export interface UseIntegrationDestinationsReturn {
  destinations: IntegrationDestination[];
  loading: boolean;
  error: string | null;
  refetch: () => Promise<void>;
  createDestination: (data: CreateDestinationRequest) => Promise<IntegrationDestination>;
  updateDestination: (id: string, data: Partial<CreateDestinationRequest> & { version: number }) => Promise<IntegrationDestination>;
  deleteDestination: (id: string) => Promise<void>;
  testConnection: (id: string) => Promise<{ result: string; message?: string; errorDetails?: string }>;
  manualDelivery: (id: string, documentIds: string[], reviewId?: string) => Promise<{ deliveryJobId: string; status: string; documentCount: number }>;
}

export function useIntegrationDestinations(): UseIntegrationDestinationsReturn {
  const [destinations, setDestinations] = useState<IntegrationDestination[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchDestinations = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch(`${API_BASE}/integrations/destinations`);
      if (!response.ok) {
        throw new Error(`Failed to fetch destinations: ${response.statusText}`);
      }
      const data: IntegrationDestination[] = await response.json();
      setDestinations(data);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unknown error occurred';
      setError(message);
      console.error('Error fetching integration destinations:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  // NOTE: Removed auto-fetch on component mount to avoid API errors when backend is not running.
  // Components can call refetch() manually when needed.
  // useEffect(() => {
  //   fetchDestinations();
  // }, [fetchDestinations]);

  const createDestination = useCallback(async (data: CreateDestinationRequest): Promise<IntegrationDestination> => {
    setError(null);
    try {
      const response = await fetch(`${API_BASE}/integrations/destinations`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData.error || `Failed to create destination: ${response.statusText}`);
      }
      const newDestination: IntegrationDestination = await response.json();
      setDestinations((prev) => [...prev, newDestination]);
      return newDestination;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unknown error occurred';
      setError(message);
      throw err;
    }
  }, []);

  const updateDestination = useCallback(
    async (id: string, data: Partial<CreateDestinationRequest> & { version: number }): Promise<IntegrationDestination> => {
      setError(null);
      try {
        const response = await fetch(`${API_BASE}/integrations/destinations/${id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(data),
        });
        if (!response.ok) {
          const errData = await response.json().catch(() => ({}));
          throw new Error(errData.error || `Failed to update destination: ${response.statusText}`);
        }
        const updated: IntegrationDestination = await response.json();
        setDestinations((prev) => prev.map((d) => (d.id === id ? updated : d)));
        return updated;
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Unknown error occurred';
        setError(message);
        throw err;
      }
    },
    []
  );

  const deleteDestination = useCallback(async (id: string): Promise<void> => {
    setError(null);
    try {
      const response = await fetch(`${API_BASE}/integrations/destinations/${id}`, {
        method: 'DELETE',
      });
      if (!response.ok) {
        throw new Error(`Failed to delete destination: ${response.statusText}`);
      }
      setDestinations((prev) => prev.filter((d) => d.id !== id));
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
        const response = await fetch(`${API_BASE}/integrations/destinations/${id}/test-connection`, {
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

  const manualDelivery = useCallback(
    async (id: string, documentIds: string[], reviewId?: string): Promise<{ deliveryJobId: string; status: string; documentCount: number }> => {
      setError(null);
      try {
        const response = await fetch(`${API_BASE}/integrations/destinations/${id}/deliver`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ documentIds, reviewId }),
        });
        if (!response.ok) {
          throw new Error(`Delivery failed: ${response.statusText}`);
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
    destinations,
    loading,
    error,
    refetch: fetchDestinations,
    createDestination,
    updateDestination,
    deleteDestination,
    testConnection,
    manualDelivery,
  };
}
