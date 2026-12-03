import { DashboardResponse, ServicesResponse } from '../types/dashboard.types';

export async function fetchServices(signal?: AbortSignal): Promise<ServicesResponse> {
  const response = await fetch('/api/services', { signal });
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(body.error || `Failed to load services (${response.status})`);
  }
  return response.json();
}

export async function fetchDashboard(
  params: { service?: string; from?: string; to?: string },
  signal?: AbortSignal
): Promise<DashboardResponse> {
  const search = new URLSearchParams();
  if (params.service && params.service !== 'all') {
    search.set('service', params.service);
  }
  if (params.from) {
    search.set('from', params.from);
  }
  if (params.to) {
    search.set('to', params.to);
  }

  const query = search.toString();
  const url = query ? `/api/dashboard?${query}` : '/api/dashboard';
  const response = await fetch(url, { signal });

  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    const details = Array.isArray(body.details) ? body.details.join(' ') : '';
    throw new Error(details || body.error || `Failed to load dashboard (${response.status})`);
  }
  return response.json();
}
