import { useCallback, useEffect, useState } from 'react';
import { listSchemaPackages } from '../api/schemaCatalogApi';
import type { CatalogQuery, SchemaCatalogResponse, SchemaPackageDto } from '../models';

type QueryState = { data?: SchemaCatalogResponse; isLoading: boolean; isError: boolean; error: Error | null };

export function useSchemaCatalogQuery(query: CatalogQuery, mode: 'loading' | 'error' | 'ready' = 'ready') {
  const [state, setState] = useState<QueryState>({ isLoading: true, isError: false, error: null });
  const [revision, setRevision] = useState(0);
  const queryKey = JSON.stringify(query);

  useEffect(() => {
    if (mode !== 'ready') return undefined;
    let active = true;
    listSchemaPackages(JSON.parse(queryKey) as CatalogQuery)
      .then((data) => { if (active) setState({ data, isLoading: false, isError: false, error: null }); })
      .catch((error: Error) => { if (active) setState({ isLoading: false, isError: true, error }); });
    return () => { active = false; };
  }, [queryKey, mode, revision]);

  const refetch = useCallback(async () => { setRevision((value) => value + 1); }, []);
  // Updates one row object in place and keeps the same items array. A new array would make the grid rebind and redraw every
  // row (flicker, lost scroll); the caller refreshes just that row. The next refetch replaces the data from the server.
  const patchItem = useCallback((packageId: string, patch: Partial<SchemaPackageDto>) => {
    const item = state.data?.items.find((entry) => entry.packageId === packageId);
    if (item) Object.assign(item, patch);
  }, [state.data]);

  if (mode === 'loading') return { data: undefined, isLoading: true, isError: false, error: null, refetch, patchItem };
  if (mode === 'error') return { data: undefined, isLoading: false, isError: true, error: new Error('Unable to load schema packages'), refetch, patchItem };
  return { ...state, refetch, patchItem };
}
