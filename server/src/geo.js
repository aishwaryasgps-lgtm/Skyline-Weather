import { getJson, memo } from './http.js';
import { NotFoundError } from './errors.js';
import { parseCoordinates } from './validators.js';

const withLabel = (l) => ({ ...l, label: l.label || [l.name, l.admin, l.country].filter(Boolean).join(', ') });

async function openMeteoSearch(q, count) {
  const params = new URLSearchParams({ name: q, count, language: 'en', format: 'json' });
  const { results = [] } = await getJson(`https://geocoding-api.open-meteo.com/v1/search?${params}`);
  return results.map((r) => ({ name: r.name, admin: r.admin1 || '', country: r.country || '', lat: r.latitude, lon: r.longitude }));
}

async function nominatimSearch(q, count) {
  const params = new URLSearchParams({ q, format: 'jsonv2', limit: count, addressdetails: 1 });
  const rows = await getJson(`https://nominatim.openstreetmap.org/search?${params}`);
  return rows.map((r) => ({
    name: r.name || r.display_name.split(',')[0],
    admin: r.address?.state || r.address?.county || r.address?.region || '',
    country: r.address?.country || '',
    lat: Number(r.lat),
    lon: Number(r.lon),
    label: r.display_name,
  }));
}

export function searchLocations(q, count = 5) {
  const query = q.trim();
  return memo(`s:${count}:${query.toLowerCase()}`, async () => {
    const preferOsm = /\d{3,}/.test(query) || query.split(/\s+/).length > 3;
    const providers = preferOsm ? [nominatimSearch, openMeteoSearch] : [openMeteoSearch, nominatimSearch];
    let results = [];
    let lastError;
    for (const search of providers) {
      try { results = results.concat(await search(query, count)); } catch (e) { lastError = e; }
      if (results.length >= 3 || (results.length && !preferOsm)) break;
    }
    if (!results.length && lastError) throw lastError;
    const seen = new Set();
    return results
      .filter((r) => { const key = `${r.lat.toFixed(2)},${r.lon.toFixed(2)}`; return !seen.has(key) && seen.add(key); })
      .slice(0, count)
      .map(withLabel);
  });
}

export function reverseGeocode(lat, lon) {
  return memo(`r:${lat.toFixed(3)},${lon.toFixed(3)}`, async () => {
    try {
      const params = new URLSearchParams({ lat, lon, format: 'jsonv2', zoom: 10, addressdetails: 1 });
      const { address: a = {}, name } = await getJson(`https://nominatim.openstreetmap.org/reverse?${params}`);
      return withLabel({
        name: a.city || a.town || a.village || a.municipality || a.county || name || 'Pinned location',
        admin: a.state || '',
        country: a.country || '',
        lat,
        lon,
      });
    } catch {
      return withLabel({ name: `${lat.toFixed(3)}, ${lon.toFixed(3)}`, admin: '', country: '', lat, lon });
    }
  });
}

export async function resolveLocation({ q, lat, lon, name, country }) {
  if (Number.isFinite(lat) && Number.isFinite(lon)) {
    return name ? withLabel({ name, admin: '', country: country || '', lat, lon }) : reverseGeocode(lat, lon);
  }
  const coords = parseCoordinates(q);
  if (coords) return reverseGeocode(coords.lat, coords.lon);
  const [best] = await searchLocations(q, 5);
  if (!best) throw new NotFoundError(`We couldn't find "${q}". Check the spelling, or try a nearby city, a postal code or "lat, lon".`);
  return best;
}
