const BASE = import.meta.env.VITE_API_URL || '';

async function req(path, opts = {}) {
  let res;
  try {
    res = await fetch(BASE + path, { ...opts, headers: { 'Content-Type': 'application/json', ...opts.headers } });
  } catch (e) {
    if (e.name === 'AbortError') throw e;
    throw new Error('Cannot reach the Skyline server. Check your connection and that the API is running.');
  }
  if (res.status === 204) return null;
  const body = await res.json().catch(() => null);
  if (!res.ok) throw Object.assign(new Error(body?.error || `Request failed (${res.status}).`), { details: body?.details, status: res.status });
  return body;
}

const qs = (o) => new URLSearchParams(Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== ''))).toString();

export const api = {
  weather: (p) => req(`/api/weather?${qs(p)}`),
  geocode: (q, signal) => req(`/api/geocode?${qs({ q })}`, { signal }),
  extras: (p) => req(`/api/extras?${qs(p)}`),
  records: {
    list: (search) => req(`/api/records?${qs({ search })}`),
    create: (b) => req('/api/records', { method: 'POST', body: JSON.stringify(b) }),
    update: (id, b) => req(`/api/records/${id}`, { method: 'PUT', body: JSON.stringify(b) }),
    updateDay: (id, date, b) => req(`/api/records/${id}/days/${date}`, { method: 'PATCH', body: JSON.stringify(b) }),
    remove: (id) => req(`/api/records/${id}`, { method: 'DELETE' }),
  },
  exportUrl: (format, ids) => `${BASE}/api/records/export?${qs({ format, ids })}`,
};
