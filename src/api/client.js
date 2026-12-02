// One fetch wrapper for every dashboard call. All data comes from the backend at
// `${VITE_API_URL}/api/...` (set VITE_API_URL in .env, e.g. http://localhost:5000).

const BASE = (import.meta.env?.VITE_API_URL || '').replace(/\/$/, '');
export const TOKEN_KEY = 'kivo-admin-token';

export class ApiError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

function cleanQuery(query = {}) {
  return Object.fromEntries(
    Object.entries(query).filter(([, v]) => v !== undefined && v !== null && v !== '' && v !== 'all'),
  );
}

async function request(method, path, { query, body } = {}) {
  const q = cleanQuery(query);

  if (!BASE) {
    throw new ApiError(0, 'The dashboard is not connected to the API. Set VITE_API_URL in dashboard .env and restart npm run dev.');
  }

  const qs = Object.keys(q).length ? `?${new URLSearchParams(q)}` : '';
  const token = localStorage.getItem(TOKEN_KEY);
  const isForm = body instanceof FormData;
  let res;
  try {
    res = await fetch(`${BASE}/api${path}${qs}`, {
      method,
      headers: {
        ...(isForm || body === undefined ? {} : { 'Content-Type': 'application/json' }),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, 'Cannot reach the server. Check your connection.');
  }
  let data = null;
  try {
    data = await res.json();
  } catch {
    /* empty body */
  }
  if (!res.ok) {
    if (res.status === 401) window.dispatchEvent(new Event('kivo:unauthorized'));
    throw new ApiError(res.status, data?.message || data?.error || `Request failed (${res.status})`, data);
  }
  return data;
}

export const api = {
  get: (path, query) => request('GET', path, { query }),
  post: (path, body) => request('POST', path, { body }),
  patch: (path, body) => request('PATCH', path, { body }),
  del: (path) => request('DELETE', path),
};
