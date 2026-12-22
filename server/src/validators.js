import { ValidationError } from './errors.js';

export const MIN_DATE = '1940-01-01';
export const MAX_SPAN_DAYS = 60;
export const MAX_FUTURE_DAYS = 16;
const ISO = /^\d{4}-\d{2}-\d{2}$/;

export const todayISO = (now = new Date()) => now.toISOString().slice(0, 10);
export function addDays(iso, n) {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
export const daysBetween = (a, b) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 864e5);
export function isRealDate(s) {
  if (typeof s !== 'string' || !ISO.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

export function validateDateRange(start, end, now = new Date()) {
  const errors = [];
  if (!isRealDate(start)) errors.push('Start date must be a real date in YYYY-MM-DD format.');
  if (!isRealDate(end)) errors.push('End date must be a real date in YYYY-MM-DD format.');
  if (errors.length) return errors;
  const maxEnd = addDays(todayISO(now), MAX_FUTURE_DAYS);
  if (start < MIN_DATE) errors.push(`Start date cannot be earlier than ${MIN_DATE} (no weather archive before that).`);
  if (end < start) errors.push('End date must be on or after the start date.');
  if (end > maxEnd) errors.push(`End date cannot be later than ${maxEnd} — forecasts only reach ${MAX_FUTURE_DAYS} days ahead.`);
  if (end >= start && daysBetween(start, end) + 1 > MAX_SPAN_DAYS) errors.push(`Date range is limited to ${MAX_SPAN_DAYS} days.`);
  return errors;
}

export function validateLocationText(q) {
  const t = typeof q === 'string' ? q.trim() : '';
  if (t.length < 2) return ['Enter a location: city, postal code, landmark or "lat, lon".'];
  if (t.length > 120) return ['Location is too long (max 120 characters).'];
  if (/[<>{}\\]/.test(t)) return ['Location contains unsupported characters.'];
  return [];
}

export function validateNotes(notes) {
  if (notes == null) return [];
  if (typeof notes !== 'string') return ['Notes must be text.'];
  return notes.length > 500 ? ['Notes are limited to 500 characters.'] : [];
}

export function assertValid(errors) {
  if (errors.length) throw new ValidationError(errors[0], errors);
}

export function parseCoordinates(q) {
  const m = /^\s*(-?\d{1,3}(?:\.\d+)?)\s*[,;\s]\s*(-?\d{1,3}(?:\.\d+)?)\s*$/.exec(q || '');
  if (!m) return null;
  const lat = Number(m[1]), lon = Number(m[2]);
  if (lat < -90 || lat > 90 || lon < -180 || lon > 180) {
    throw new ValidationError('Coordinates out of range: latitude must be −90…90 and longitude −180…180.');
  }
  return { lat, lon };
}

export function validateDayValues({ tempMax, tempMin, precipitation }) {
  const errors = [];
  const nums = { 'High': tempMax, 'Low': tempMin, 'Rain': precipitation };
  for (const [k, v] of Object.entries(nums)) if (typeof v !== 'number' || !Number.isFinite(v)) errors.push(`${k} must be a number.`);
  if (errors.length) return errors;
  if (tempMax < -90 || tempMax > 60 || tempMin < -90 || tempMin > 60) errors.push('Temperatures must be between −90 °C and 60 °C.');
  if (tempMin > tempMax) errors.push('The low cannot be higher than the high.');
  if (precipitation < 0 || precipitation > 2000) errors.push('Rain must be between 0 and 2000 mm.');
  return errors;
}
