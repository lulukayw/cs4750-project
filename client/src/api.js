// The login token lives in memory only, so refreshing the page logs you out
let token = null;
let onUnauthorized = null;

export function setToken(value) {
  token = value;
}

// Called when the server rejects the token (expired or invalid) on a request that sent one
export function setUnauthorizedHandler(handler) {
  onUnauthorized = handler;
}

// Small fetch wrapper: sends JSON and the auth token, and throws the server's error message
export async function api(path, { method = 'GET', body } = {}) {
  const headers = {};
  if (body) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`/api${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && token) onUnauthorized?.();
  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return data;
}
