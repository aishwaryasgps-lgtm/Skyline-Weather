import { getJson, memo } from './http.js';

function mapInfo({ lat, lon }) {
  const d = 0.06;
  const bbox = [lon - d, lat - d * 0.6, lon + d, lat + d * 0.6].map((n) => n.toFixed(5)).join('%2C');
  const key = process.env.GOOGLE_MAPS_API_KEY;
  return {
    provider: key ? 'google' : 'openstreetmap',
    embedUrl: key
      ? `https://www.google.com/maps/embed/v1/place?key=${key}&q=${encodeURIComponent(`${lat},${lon}`)}&zoom=11`
      : `https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${lat}%2C${lon}`,
    googleUrl: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${lat},${lon}`)}`,
  };
}

async function wikipedia(name, country) {
  for (const title of [name, `${name}, ${country}`].filter(Boolean)) {
    try {
      const j = await getJson(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title)}?redirect=true`);
      if (j.type === 'standard' && j.extract) {
        return { title: j.title, extract: j.extract, thumbnail: j.thumbnail?.source ?? null, url: j.content_urls?.desktop?.page ?? null };
      }
    } catch {}
  }
  return null;
}

async function youtube(name, country) {
  const q = `${name} ${country} travel guide`.trim();
  const searchUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`;
  const key = process.env.YOUTUBE_API_KEY;
  if (!key) return { configured: false, searchUrl, videos: [] };
  try {
    const j = await getJson(`https://www.googleapis.com/youtube/v3/search?${new URLSearchParams({ part: 'snippet', type: 'video', maxResults: 6, safeSearch: 'strict', videoEmbeddable: 'true', q, key })}`);
    return {
      configured: true, searchUrl,
      videos: (j.items || []).map((v) => ({ id: v.id.videoId, title: v.snippet.title, channel: v.snippet.channelTitle, thumbnail: v.snippet.thumbnails?.medium?.url })),
    };
  } catch (e) {
    return { configured: true, searchUrl, videos: [], error: e.message };
  }
}

export const getExtras = ({ name, country, lat, lon }) =>
  memo(`x:${lat.toFixed(2)},${lon.toFixed(2)}`, async () => {
    const [wiki, yt] = await Promise.all([wikipedia(name, country), youtube(name, country)]);
    return { map: mapInfo({ lat, lon }), wikipedia: wiki, youtube: yt };
  }, 30 * 60_000);
