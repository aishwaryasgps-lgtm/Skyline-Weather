const W = {
  0: ['Clear sky', '☀️', '🌙', 'clear'], 1: ['Mainly clear', '🌤️', '🌙', 'clear'], 2: ['Partly cloudy', '⛅', '☁️', 'cloud'],
  3: ['Overcast', '☁️', '☁️', 'cloud'], 45: ['Fog', '🌫️', '🌫️', 'fog'], 48: ['Rime fog', '🌫️', '🌫️', 'fog'],
  51: ['Light drizzle', '🌦️', '🌧️', 'rain'], 53: ['Drizzle', '🌦️', '🌧️', 'rain'], 55: ['Heavy drizzle', '🌧️', '🌧️', 'rain'],
  56: ['Freezing drizzle', '🌧️', '🌧️', 'rain'], 57: ['Freezing drizzle', '🌧️', '🌧️', 'rain'],
  61: ['Light rain', '🌦️', '🌧️', 'rain'], 63: ['Rain', '🌧️', '🌧️', 'rain'], 65: ['Heavy rain', '🌧️', '🌧️', 'rain'],
  66: ['Freezing rain', '🌧️', '🌧️', 'rain'], 67: ['Freezing rain', '🌧️', '🌧️', 'rain'],
  71: ['Light snow', '🌨️', '🌨️', 'snow'], 73: ['Snow', '❄️', '❄️', 'snow'], 75: ['Heavy snow', '❄️', '❄️', 'snow'], 77: ['Snow grains', '🌨️', '🌨️', 'snow'],
  80: ['Light showers', '🌦️', '🌧️', 'rain'], 81: ['Showers', '🌧️', '🌧️', 'rain'], 82: ['Violent showers', '⛈️', '⛈️', 'storm'],
  85: ['Snow showers', '🌨️', '🌨️', 'snow'], 86: ['Heavy snow showers', '❄️', '❄️', 'snow'],
  95: ['Thunderstorm', '⛈️', '⛈️', 'storm'], 96: ['Thunderstorm, hail', '⛈️', '⛈️', 'storm'], 99: ['Severe thunderstorm', '⛈️', '⛈️', 'storm'],
};
export const wmo = (code, isDay = 1) => {
  const w = W[code] || ['Unknown', '🌡️', '🌡️', 'cloud'];
  return { label: w[0], icon: isDay ? w[1] : w[2], theme: w[3] };
};

export const temp = (c, unit) => (c == null ? '–' : Math.round(unit === 'F' ? (c * 9) / 5 + 32 : c));
export const wind = (kmh, unit) => (kmh == null ? '–' : Math.round(unit === 'F' ? kmh * 0.621371 : kmh));
export const windUnit = (unit) => (unit === 'F' ? 'mph' : 'km/h');
export const rain = (mm, unit) => (mm == null ? '–' : unit === 'F' ? (mm / 25.4).toFixed(2) : (+mm).toFixed(1));
export const rainUnit = (unit) => (unit === 'F' ? 'in' : 'mm');
export const compass = (deg) => ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][Math.round((deg ?? 0) / 45) % 8];

const asUTC = (s) => new Date(s.length === 10 ? `${s}T12:00:00Z` : `${s}:00Z`);
export const hhmm = (s) => s?.slice(11, 16) ?? '–';
export const hourLabel = (s) => asUTC(s).toLocaleTimeString('en-US', { timeZone: 'UTC', hour: 'numeric' });
export const dayLabel = (s, i) => (i === 0 ? 'Today' : asUTC(s).toLocaleDateString('en-US', { timeZone: 'UTC', weekday: 'short' }));
export const dateLabel = (s) => asUTC(s).toLocaleDateString('en-US', { timeZone: 'UTC', month: 'short', day: 'numeric' });
export const clockLabel = (s) => asUTC(s).toLocaleString('en-US', { timeZone: 'UTC', weekday: 'long', hour: 'numeric', minute: '2-digit' });

export function aqiBand(v) {
  if (v == null) return { label: 'Unavailable', tone: 'na' };
  if (v <= 50) return { label: 'Good', tone: 'good' };
  if (v <= 100) return { label: 'Moderate', tone: 'ok' };
  if (v <= 150) return { label: 'Unhealthy for sensitive groups', tone: 'warn' };
  if (v <= 200) return { label: 'Unhealthy', tone: 'bad' };
  return { label: 'Very unhealthy', tone: 'bad' };
}
export const uvBand = (v) => (v == null ? '–' : v < 3 ? 'Low' : v < 6 ? 'Moderate' : v < 8 ? 'High' : v < 11 ? 'Very high' : 'Extreme');

export function buildInsights(w, unit) {
  const c = w.current, d = w.daily, out = [];
  const T = (x) => `${temp(x, unit)}°`;
  const userOffset = -new Date().getTimezoneOffset() * 60;
  const diff = (w.utcOffsetSeconds - userOffset) / 3600;
  if (Math.abs(diff) >= 1) {
    out.push({ icon: '🕒', title: 'Time difference', text: `It's ${clockLabel(c.time)} there — ${Math.abs(diff)} h ${diff > 0 ? 'ahead of' : 'behind'} you. Plan calls and check-ins accordingly.` });
  }
  if (d.precipitation_probability_max[0] >= 50 || c.precipitation > 0.2) out.push({ icon: '☂️', title: 'Bring an umbrella', text: `${d.precipitation_probability_max[0]}% chance of precipitation today (${rain(d.precipitation_sum[0], unit)} ${rainUnit(unit)} expected).` });
  const rainyDays = d.precipitation_probability_max.slice(1).filter((p) => p >= 60).length;
  if (rainyDays >= 2) out.push({ icon: '🗓️', title: 'Wet stretch ahead', text: `${rainyDays} of the next 4 days look rainy — pack a waterproof layer and plan indoor backups.` });
  if (d.uv_index_max[0] >= 6) out.push({ icon: '🧴', title: 'Strong UV', text: `UV peaks at ${Math.round(d.uv_index_max[0])} (${uvBand(d.uv_index_max[0]).toLowerCase()}). Sunscreen and a hat, even if it's cloudy.` });
  const aqi = w.airQuality?.us_aqi;
  if (aqi > 100) out.push({ icon: '😷', title: 'Air quality alert', text: `US AQI is ${aqi} (${aqiBand(aqi).label.toLowerCase()}). Limit long outdoor exercise; sensitive travellers may want a mask.` });
  if (Math.abs(c.apparent_temperature - c.temperature_2m) >= 4) out.push({ icon: '🧥', title: 'Dress for "feels like"', text: `It feels like ${T(c.apparent_temperature)}, not ${T(c.temperature_2m)} — ${c.apparent_temperature < c.temperature_2m ? 'wind or damp is biting' : 'humidity makes it muggy'}.` });
  if (d.temperature_2m_max[0] - d.temperature_2m_min[0] >= 12) out.push({ icon: '🧅', title: 'Layer up', text: `Today swings from ${T(d.temperature_2m_min[0])} to ${T(d.temperature_2m_max[0])}. Wear layers you can shed.` });
  if (d.wind_gusts_10m_max[0] >= 45) out.push({ icon: '💨', title: 'Gusty day', text: `Gusts up to ${wind(d.wind_gusts_10m_max[0], unit)} ${windUnit(unit)} — secure hats, avoid exposed viewpoints, expect ferry or flight delays.` });
  if (c.temperature_2m >= 30 && c.relative_humidity_2m >= 65) out.push({ icon: '💧', title: 'Hot and humid', text: 'Heat stress builds fast in this combination. Hydrate, and schedule walking for early morning or evening.' });
  if (d.temperature_2m_min[0] <= 1 || c.temperature_2m <= 1) out.push({ icon: '🧊', title: 'Freezing temperatures', text: 'Expect icy pavements, especially at night and early morning.' });
  const swing = d.temperature_2m_max[4] - d.temperature_2m_max[0];
  if (Math.abs(swing) >= 8) out.push({ icon: swing > 0 ? '📈' : '📉', title: 'Big change coming', text: `Highs go from ${T(d.temperature_2m_max[0])} today to ${T(d.temperature_2m_max[4])} in four days.` });
  const [sr, ss] = [d.sunrise[0], d.sunset[0]];
  const mins = (Date.parse(`${ss}:00Z`) - Date.parse(`${sr}:00Z`)) / 60000;
  if (Number.isFinite(mins)) out.push({ icon: '🌅', title: 'Daylight', text: `${Math.floor(mins / 60)} h ${Math.round(mins % 60)} min of daylight — sunrise ${hhmm(sr)}, sunset ${hhmm(ss)}.` });
  if (out.length < 3) out.unshift({ icon: '👍', title: 'Easy conditions', text: 'Nothing unusual in the forecast — a good window for outdoor plans.' });
  return out.slice(0, 6);
}

export const todayISO = () => new Date().toISOString().slice(0, 10);
export const addDays = (iso, n) => { const d = new Date(`${iso}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
