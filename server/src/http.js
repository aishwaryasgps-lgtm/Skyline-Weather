import { UpstreamError } from './errors.js';

export async function getJson(url, { headers = {}, timeout = 9000 } = {}) {
  const host = new URL(url).hostname;
  let res;
  try {
    res = await fetch(url, {
      headers: { Accept: 'application/json', 'User-Agent': 'SkylineWeather/1.0 (assessment project)', ...headers },
      signal: AbortSignal.timeout(timeout),
    });
  } catch {
    throw new UpstreamError(`Could not reach ${host}. Check your connection and try again.`);
  }
  if (!res.ok) throw new UpstreamError(`${host} responded with HTTP ${res.status}.`);
  try { return await res.json(); }
  catch { throw new UpstreamError(`${host} returned an unreadable response.`); }
}

const cache = new Map();

export async function memo(key, fn, ttl = 10 * 60_000) {
  const hit = cache.get(key);
  if (hit && hit.expires > Date.now()) return hit.value;
  const value = await fn();
  cache.set(key, { value, expires: Date.now() + ttl });
  if (cache.size > 500) cache.delete(cache.keys().next().value);
  return value;
}
