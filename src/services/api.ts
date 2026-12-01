import { getAccessToken, isSupabaseConfigured } from '../lib/supabase';

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, '') || '';
const WS_BASE_URL = (import.meta.env.VITE_WS_BASE_URL as string | undefined)?.replace(/\/$/, '') || '';

export const isGoBackendConfigured = Boolean(API_BASE_URL && isSupabaseConfigured);

export class ApiError extends Error {
  status: number;
  code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  if (!API_BASE_URL) {
    throw new ApiError(503, 'API_NOT_CONFIGURED', 'API Go non configurée (VITE_API_BASE_URL absent).');
  }

  const token = await getAccessToken();
  const headers = new Headers(init.headers);
  if (!headers.has('Content-Type') && init.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers,
  });

  if (!res.ok) {
    let code = 'HTTP_ERROR';
    let message = `Erreur serveur (${res.status})`;
    try {
      const errBody = await res.json();
      code = errBody.code || code;
      message = errBody.message || message;
    } catch {
      // ignore json parse error
    }
    throw new ApiError(res.status, code, message);
  }

  return res.json() as Promise<T>;
}

export async function openTrackingWebSocket(
  interventionId: string,
  onLocation: (data: {
    lat: number;
    lng: number;
    heading: number;
    speed_mps: number;
    accuracy_meters: number;
    recorded_at: string;
  }) => void,
  onStatusChange?: (connected: boolean) => void
): Promise<WebSocket | null> {
  if (!WS_BASE_URL || !isSupabaseConfigured) return null;
  const token = await getAccessToken();
  if (!token) return null;

  const res = await fetch(`${API_BASE_URL}/interventions/${interventionId}/ws-ticket`, { method: "POST", headers: { Authorization: `Bearer ${token}` } }); if(!res.ok) return null; const { ticket } = await res.json(); if(!ticket) return null; const ws = new WebSocket(`${WS_BASE_URL}/ws/interventions/${interventionId}/tracking?ticket=${encodeURIComponent(ticket)}`);
  ws.onopen = () => onStatusChange?.(true);
  ws.onclose = () => onStatusChange?.(false);
  ws.onerror = () => onStatusChange?.(false);
  ws.onmessage = (evt) => {
    try {
      const parsed = JSON.parse(evt.data);
      if (typeof parsed.lat === 'number' && typeof parsed.lng === 'number') {
        onLocation(parsed);
      }
    } catch {
      // ignore malformed frame
    }
  };
  return ws;
}
