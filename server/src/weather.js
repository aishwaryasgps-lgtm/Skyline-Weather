import { getJson } from './http.js';
import { addDays, todayISO } from './validators.js';

const qs = (o) => new URLSearchParams(o).toString();

export async function getWeather(lat, lon) {
  const forecastUrl = `https://api.open-meteo.com/v1/forecast?${qs({
    latitude: lat, longitude: lon, timezone: 'auto', forecast_days: 5,
    current: 'temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,cloud_cover,pressure_msl,wind_speed_10m,wind_direction_10m,wind_gusts_10m',
    hourly: 'temperature_2m,precipitation_probability,weather_code,is_day',
    daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,sunrise,sunset,uv_index_max,wind_gusts_10m_max',
  })}`;
  const aqiUrl = `https://air-quality-api.open-meteo.com/v1/air-quality?${qs({
    latitude: lat, longitude: lon, timezone: 'auto', current: 'us_aqi,pm2_5,pm10',
  })}`;

  const [fc, aqi] = await Promise.allSettled([getJson(forecastUrl), getJson(aqiUrl)]);
  if (fc.status === 'rejected') throw fc.reason;
  const f = fc.value;
  return {
    timezone: f.timezone,
    utcOffsetSeconds: f.utc_offset_seconds,
    current: f.current,
    hourly: f.hourly,
    daily: f.daily,
    airQuality: aqi.status === 'fulfilled' ? aqi.value.current ?? null : null,
  };
}

const DAILY = 'weather_code,temperature_2m_max,temperature_2m_min,temperature_2m_mean,precipitation_sum';
const ARCHIVE_LAG_DAYS = 6;

async function fetchSegment(base, lat, lon, start, end, kind) {
  const j = await getJson(`${base}?${qs({ latitude: lat, longitude: lon, start_date: start, end_date: end, daily: DAILY, timezone: 'auto' })}`);
  const d = j.daily;
  if (!d?.time) return [];
  return d.time.map((date, i) => ({
    date, kind,
    tempMax: d.temperature_2m_max[i], tempMin: d.temperature_2m_min[i], tempMean: d.temperature_2m_mean[i],
    precipitation: d.precipitation_sum[i], weatherCode: d.weather_code[i],
  }));
}

export async function getDailyRange(lat, lon, start, end) {
  const cutoff = addDays(todayISO(), -ARCHIVE_LAG_DAYS);
  const jobs = [];
  if (start <= cutoff) jobs.push(fetchSegment('https://archive-api.open-meteo.com/v1/archive', lat, lon, start, end < cutoff ? end : cutoff, 'observed'));
  if (end > cutoff) jobs.push(fetchSegment('https://api.open-meteo.com/v1/forecast', lat, lon, start > cutoff ? start : addDays(cutoff, 1), end, end < todayISO() ? 'observed' : 'forecast'));
  const rows = (await Promise.all(jobs)).flat().sort((a, b) => a.date.localeCompare(b.date));
  if (!rows.length) throw new Error('No weather data returned for that range.');
  return rows;
}
