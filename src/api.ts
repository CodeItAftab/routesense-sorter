import type {
  AlertRecord,
  InsightsResponse,
  MlStatusResponse,
  ParcelRecord,
  PinZoneEntry,
  SettingsResponse,
  SummaryResponse,
} from './types';

export const API_URL = (import.meta.env.VITE_API_URL || 'https://m37unyc2dg.execute-api.ap-south-1.amazonaws.com').replace(/\/$/, '');
export const WS_URL = import.meta.env.VITE_WS_URL || 'wss://2zkbmkf753.execute-api.ap-south-1.amazonaws.com/prod';

async function request<T>(path: string, token: string, init?: RequestInit): Promise<T> {
  if (!API_URL) throw new Error('VITE_API_URL is not configured.');
  const method = (init?.method || 'GET').toUpperCase();
  const maxAttempts = method === 'GET' ? 3 : 2;
  let lastErr: Error | null = null;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      const res = await fetch(`${API_URL}${path}`, {
        ...init,
        cache: 'no-store',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
          ...(init?.headers || {}),
        },
      });
      const text = await res.text();
      if (res.ok) return (text ? JSON.parse(text) : {}) as T;

      let msg = `Request failed (${res.status})`;
      try {
        const parsed = JSON.parse(text);
        if (parsed.error) msg = parsed.error;
      } catch {
        if (text) msg = text;
      }
      lastErr = new Error(msg);
      if ((res.status === 502 || res.status === 503 || res.status === 504) && attempt < maxAttempts) {
        await new Promise((r) => setTimeout(r, 450 * attempt));
        continue;
      }
      throw lastErr;
    } catch (err) {
      lastErr = err instanceof Error ? err : new Error('Network error');
      if (attempt < maxAttempts) {
        await new Promise((r) => setTimeout(r, 450 * attempt));
        continue;
      }
      throw lastErr;
    }
  }
  throw lastErr || new Error('Request failed');
}

export const api = {
  getSummary: (token: string, station = 'SIM1') =>
    request<SummaryResponse>(`/summary?station_id=${encodeURIComponent(station)}`, token),

  getParcels: (token: string, station = 'SIM1', q = '', bin = '') => {
    const params = new URLSearchParams({ station_id: station });
    if (q) params.set('q', q);
    if (bin) params.set('bin', bin);
    return request<{ items: ParcelRecord[]; count: number }>(`/parcels?${params}`, token);
  },

  getExceptions: (token: string, station = 'SIM1') =>
    request<{ items: ParcelRecord[]; count: number }>(`/exceptions?station_id=${encodeURIComponent(station)}`, token),

  resolveException: (token: string, eventId: string, pin: string, bin: string) =>
    request<{ ok: boolean }>('/exceptions/resolve', token, {
      method: 'POST',
      body: JSON.stringify({ event_id: eventId, pin, bin }),
    }),

  getAlerts: (token: string, station = 'SIM1') =>
    request<{ items: AlertRecord[]; count: number }>(`/alerts?station_id=${encodeURIComponent(station)}`, token),

  ackAlert: (token: string, station: string, alertKey: string, action: 'ack' | 'clear') =>
    request<{ ok: boolean }>(`/alerts/ack?station_id=${encodeURIComponent(station)}`, token, {
      method: 'POST',
      body: JSON.stringify({ alert_key: alertKey, action }),
    }),

  emptyBin: (token: string, station: string, bin: string) =>
    request<{ ok: boolean }>(`/bins/empty?station_id=${encodeURIComponent(station)}`, token, {
      method: 'POST',
      body: JSON.stringify({ bin }),
    }),

  sendCmd: (token: string, station: string, action: 'start' | 'stop' | 'reset_counts') =>
    request<{ ok: boolean }>(`/cmd?station_id=${encodeURIComponent(station)}`, token, {
      method: 'POST',
      body: JSON.stringify({ action }),
    }),

  getSettings: (token: string, station = 'SIM1') =>
    request<SettingsResponse>(`/settings?station_id=${encodeURIComponent(station)}`, token),

  updateSettings: (token: string, station: string, thresholds: Record<string, unknown>) =>
    request<{ ok: boolean; thresholds: Record<string, unknown> }>(`/settings?station_id=${encodeURIComponent(station)}`, token, {
      method: 'PUT',
      body: JSON.stringify({ thresholds }),
    }),

  upsertPinZone: (token: string, entry: Partial<PinZoneEntry> & { delete?: boolean }) =>
    request<{ ok: boolean }>('/settings/pinzone', token, {
      method: 'PUT',
      body: JSON.stringify(entry),
    }),

  getInsights: (token: string, station = 'SIM1') =>
    request<InsightsResponse>(`/insights?station_id=${encodeURIComponent(station)}`, token),

  getMlStatus: (token: string) => request<MlStatusResponse>('/ml/status', token),

  exportMlJsonl: async (token: string) => {
    const res = await fetch(`${API_URL}/ml/export`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) throw new Error('ML Export failed');
    return res.text();
  },

  exportCsvUrl: (station = 'SIM1') => `${API_URL}/export/parcels.csv?station_id=${encodeURIComponent(station)}`,
};
