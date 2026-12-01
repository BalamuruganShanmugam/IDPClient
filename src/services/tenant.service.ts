import { delay } from './api.service';
import { isServerApiConfigured, requestJson } from './apiClient';
import { API_ENDPOINTS } from './apiRoutes';
import { mockTenant } from './mockData';

export async function getMockTenant() {
  if (isServerApiConfigured()) {
    return requestJson<typeof mockTenant>(API_ENDPOINTS.tenant.current);
  }

  return delay(mockTenant);
}
