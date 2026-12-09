import axios from 'axios';

// In dev, Vite proxies /api and /images to the backend (see vite.config.js).
// In production set VITE_API_URL to the API origin, e.g. https://api.example.com
export const API_ORIGIN = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');

export const api = axios.create({ baseURL: `${API_ORIGIN}/api`, withCredentials: true, timeout: 20000 });

const TOKEN_KEY = 'carbook.token';
let onSessionLost = () => {};
let refreshing = null;

export const session = {
  get token() {
    try {
      return localStorage.getItem(TOKEN_KEY);
    } catch {
      return null;
    }
  },
  set(token) {
    try {
      if (token) localStorage.setItem(TOKEN_KEY, token);
      else localStorage.removeItem(TOKEN_KEY);
    } catch {
      /* storage unavailable */
    }
  },
  onLost(fn) {
    onSessionLost = fn;
  },
};

api.interceptors.request.use((config) => {
  const token = session.token;
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (res) => res,
  async (error) => {
    const original = error.config || {};
    const isAuthCall = /\/auth\/(login|register|refresh-token|logout)/.test(original.url || '');
    if (error.response?.status === 401 && !original._retried && !isAuthCall && session.token) {
      original._retried = true;
      try {
        refreshing ||= api.post('/auth/refresh-token').finally(() => {
          refreshing = null;
        });
        const { data } = await refreshing;
        session.set(data.token);
        original.headers.Authorization = `Bearer ${data.token}`;
        return api(original);
      } catch {
        session.set(null);
        onSessionLost();
      }
    }
    return Promise.reject(error);
  }
);

/** Human-readable message + per-field errors from an API error. */
export function readError(err, fallback = 'Something went wrong. Please try again.') {
  if (!err?.response) {
    return { message: 'Can’t reach Carbook right now. Check your connection and try again.', fields: {}, offline: true };
  }
  const data = err.response.data || {};
  const fields = { ...(data.fields || {}) };
  if (data.field && data.error) fields[data.field] = data.error;
  return { message: data.error || fallback, fields, status: err.response.status, code: data.code };
}

export const imageUrl = (path) => (!path ? null : /^https:\/\//.test(path) ? path : `${API_ORIGIN}${path}`);
