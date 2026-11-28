// src/lib/api.ts
import axios from 'axios';
import { usesSupabase } from './supabase';
import { supabaseAuthApi, supabaseTripsApi, supabaseItineraryApi, supabaseChatApi, supabaseVotingApi, supabaseNotificationsApi, supabasePlacesApi, supabasePlaceNotesApi } from './supabaseApi';

type ApiErrorBody = {
  error?: string | { message?: string }[];
};

export function resolveBaseUrl(): string {
  const envUrl = process.env.NEXT_PUBLIC_API_URL;
  if (envUrl && envUrl.trim().length > 0) {
    return envUrl.trim().replace(/\/$/, '');
  }

  if (typeof window !== 'undefined') {
    const customUrl = localStorage.getItem('ws_api_url');
    if (customUrl && customUrl.trim().length > 0) {
      return customUrl.trim().replace(/\/$/, '');
    }
  }

  return 'http://localhost:4000';
}

const api = axios.create({
  baseURL: resolveBaseUrl(),
  withCredentials: true,
});

api.interceptors.request.use((config) => {
  config.baseURL = resolveBaseUrl();
  if (typeof window !== 'undefined') {
    const token = localStorage.getItem('ws_token');
    if (token) config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (err) => {
    const requestUrl = typeof err.config?.url === 'string' ? err.config.url : '';
    const isAuthRequest = requestUrl.startsWith('/api/auth/');
    if (err.response?.status === 401 && !isAuthRequest && typeof window !== 'undefined') {
      localStorage.removeItem('ws_token');
      localStorage.removeItem('ws_user');
      window.location.href = '/login';
    }
    return Promise.reject(err);
  }
);

export default api;

export function getApiErrorMessage(error: unknown, fallback: string): string {
  if (!axios.isAxiosError<ApiErrorBody>(error)) {
    return error instanceof Error ? error.message : fallback;
  }

  if (error.code === 'ERR_NETWORK' || !error.response) {
    return `Unable to reach backend server at ${resolveBaseUrl()}. Please verify backend status and Vercel NEXT_PUBLIC_API_URL settings.`;
  }

  const responseData = error.response?.data as ApiErrorBody & { message?: string; details?: string };
  const responseError = responseData?.error || responseData?.message;
  const responseDetails = responseData?.details;

  if (typeof responseError === 'string' && responseError.trim().length > 0) {
    return responseDetails && typeof responseDetails === 'string' && responseDetails !== responseError
      ? `${responseError} (${responseDetails})`
      : responseError;
  }

  if (Array.isArray(responseError)) {
    const messages = responseError
      .map((issue) => issue?.message || String(issue))
      .filter((message): message is string => Boolean(message));

    if (messages.length > 0) return messages.join(' ');
  }

  if (error.response?.status) {
    return `${fallback} (Server returned HTTP ${error.response.status}: ${error.response.statusText || 'Error'})`;
  }

  return fallback;
}

// --- Auth ---
export const authApi = usesSupabase() ? supabaseAuthApi : {
  googleLogin: (idToken: string) =>
    api.post('/api/auth/google', { idToken }),
  requestMagicLink: (email: string) =>
    api.post('/api/auth/magic-link/request', { email }),
  verifyMagicLink: (token: string) =>
    api.post('/api/auth/magic-link/verify', { token }),
  me: () => api.get('/api/auth/me'),
  updateProfile: (data: { email: string; name: string; avatar: string | null }) =>
    api.put('/api/auth/profile', data),
};

// --- Trips ---
export const tripsApi = usesSupabase() ? supabaseTripsApi : {
  list: () => api.get('/api/trips'),
  get: (id: string) => api.get(`/api/trips/${id}`),
  create: (data: unknown) => api.post('/api/trips', data),
  update: (id: string, data: unknown) => api.put(`/api/trips/${id}`, data),
  delete: (id: string) => api.delete(`/api/trips/${id}`),
  join: (inviteCode: string) => api.post(`/api/trips/join/${inviteCode}`),
  members: (id: string) => api.get(`/api/trips/${id}/members`),
};

// --- Itinerary ---
export const itineraryApi = usesSupabase() ? supabaseItineraryApi : {
  list: (tripId: string) => api.get(`/api/itinerary/trip/${tripId}`),
  create: (data: unknown) => api.post('/api/itinerary', data),
  update: (id: string, data: unknown) => api.put(`/api/itinerary/${id}`, data),
  delete: (id: string) => api.delete(`/api/itinerary/${id}`),
  reorder: (items: { id: string; order: number; dayIndex: number }[]) =>
    api.put('/api/itinerary/reorder/bulk', { items }),
};

// --- Chat ---
export const chatApi = usesSupabase() ? { messages: supabaseChatApi.list, send: supabaseChatApi.send } : {
  messages: (tripId: string, params?: { limit?: number; before?: string }) =>
    api.get(`/api/chat/trip/${tripId}`, { params }),
  send: (tripId: string, content: string) =>
    api.post(`/api/chat/trip/${tripId}`, { content }),
};

// --- Voting ---
export const votingApi = usesSupabase() ? supabaseVotingApi : {
  list: (tripId: string) => api.get(`/api/voting/trip/${tripId}`),
  create: (data: unknown) => api.post('/api/voting', data),
  vote: (id: string, value: 1 | -1) => api.post(`/api/voting/${id}/vote`, { value }),
  delete: (id: string) => api.delete(`/api/voting/${id}`),
};

// --- Notifications ---
export const notificationsApi = usesSupabase() ? supabaseNotificationsApi : {
  list: () => api.get('/api/notifications'),
  readAll: () => api.put('/api/notifications/read-all'),
  read: (id: string) => api.put(`/api/notifications/${id}/read`),
};

// --- Places ---
export const placesApi = usesSupabase() ? supabasePlacesApi : {
  list: (params?: { q?: string; tag?: string }) => api.get('/api/places', { params }),
  get: (id: string) => api.get(`/api/places/${id}`),
  create: (data: unknown) => api.post('/api/places', data),
  importUrl: (data: { url: string; hint?: unknown }) => api.post('/api/places/import-url', data),
  update: (id: string, data: unknown) => api.put(`/api/places/${id}`, data),
  delete: (id: string) => api.delete(`/api/places/${id}`),
};

export const placeNotesApi = usesSupabase() ? supabasePlaceNotesApi : {
  list: (placeId: string) => api.get(`/api/places/${placeId}/notes`),
  create: (placeId: string, data: { body: string; sourceUrl?: string }) =>
    api.post(`/api/places/${placeId}/notes`, data),
  update: (noteId: string, data: { body?: string; sourceUrl?: string }) =>
    api.put(`/api/places/notes/${noteId}`, data),
  delete: (noteId: string) => api.delete(`/api/places/notes/${noteId}`),
};
