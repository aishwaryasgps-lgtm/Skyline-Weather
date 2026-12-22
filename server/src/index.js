import express from 'express';
import cors from 'cors';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { AppError, NotFoundError, ValidationError } from './errors.js';
import { searchLocations, reverseGeocode, resolveLocation } from './geo.js';
import { getWeather, getDailyRange } from './weather.js';
import { getExtras } from './extras.js';
import * as repo from './records.js';
import { EXPORTERS } from './exporters.js';
import { assertValid, parseCoordinates, validateDateRange, validateDayValues, validateLocationText, validateNotes } from './validators.js';

export const app = express();
app.disable('x-powered-by');
app.use(cors());
app.use(express.json({ limit: '50kb' }));

const h = (fn) => (req, res, next) => Promise.resolve(fn(req, res)).catch(next);
const num = (v) => (v === undefined || v === null || v === '' ? NaN : Number(v));
const validCoord = (lat, lon) => Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180;

app.get('/api/health', (_req, res) => res.json({ ok: true, time: new Date().toISOString() }));

app.get('/api/geocode', h(async (req, res) => {
  const q = String(req.query.q || '').trim();
  if (q.length < 2) return res.json({ results: [] });
  const c = parseCoordinates(q);
  res.json({ results: c ? [await reverseGeocode(c.lat, c.lon)] : await searchLocations(q, 5) });
}));

app.get('/api/weather', h(async (req, res) => {
  const { q, name, country } = req.query;
  const lat = num(req.query.lat), lon = num(req.query.lon);
  const hasCoords = Number.isFinite(lat) || Number.isFinite(lon);
  if (hasCoords && !validCoord(lat, lon)) throw new ValidationError('Coordinates out of range: latitude must be −90…90 and longitude −180…180.');
  if (!hasCoords) assertValid(validateLocationText(q));
  const location = await resolveLocation({ q, lat, lon, name, country });
  res.json({ location, weather: await getWeather(location.lat, location.lon) });
}));

app.get('/api/extras', h(async (req, res) => {
  const lat = num(req.query.lat), lon = num(req.query.lon);
  if (!validCoord(lat, lon)) throw new ValidationError('lat and lon are required.');
  res.json(await getExtras({ name: String(req.query.name || ''), country: String(req.query.country || ''), lat, lon }));
}));

const toRow = (b, loc) => ({
  query: b.location, locationName: loc.name, country: loc.country || '', latitude: loc.lat, longitude: loc.lon,
  startDate: b.startDate, endDate: b.endDate, notes: b.notes,
});

app.post('/api/records', h(async (req, res) => {
  const b = req.body || {};
  assertValid([...validateLocationText(b.location), ...validateDateRange(b.startDate, b.endDate), ...validateNotes(b.notes)]);
  const body = { location: b.location.trim(), startDate: b.startDate, endDate: b.endDate, notes: (b.notes || '').trim() };
  const loc = await resolveLocation({ q: body.location, lat: num(b.lat), lon: num(b.lon), name: b.name, country: b.country });
  const days = await getDailyRange(loc.lat, loc.lon, body.startDate, body.endDate);
  res.status(201).json({ record: repo.createRecord(toRow(body, loc), days), resolvedAs: loc.label });
}));

app.get('/api/records/export', h(async (req, res) => {
  const fmt = String(req.query.format || 'json').toLowerCase();
  const ex = EXPORTERS[fmt];
  if (!ex) throw new ValidationError(`Unsupported format "${fmt}". Use: ${Object.keys(EXPORTERS).join(', ')}.`);
  const ids = String(req.query.ids || '').split(',').map(Number).filter(Number.isInteger);
  const records = repo.listRecords({ ids });
  res.setHeader('Content-Type', ex.mime);
  res.setHeader('Content-Disposition', `attachment; filename="skyline-weather-export.${ex.ext}"`);
  if (ex.stream) return ex.stream(records, res);
  res.send(ex.render(records));
}));

app.get('/api/records', h(async (req, res) => {
  res.json({ records: repo.listRecords({ search: String(req.query.search || '').trim() }) });
}));
app.get('/api/records/:id', h(async (req, res) => {
  const rec = repo.getRecord(Number(req.params.id));
  if (!rec) throw new NotFoundError('That record no longer exists.');
  res.json({ record: rec });
}));

app.put('/api/records/:id', h(async (req, res) => {
  const id = Number(req.params.id);
  const cur = repo.getRecord(id);
  if (!cur) throw new NotFoundError('That record no longer exists.');
  const b = req.body || {};
  const next = {
    location: b.location !== undefined ? String(b.location).trim() : cur.query,
    startDate: b.startDate ?? cur.startDate,
    endDate: b.endDate ?? cur.endDate,
    notes: b.notes !== undefined ? String(b.notes).trim() : cur.notes,
  };
  assertValid([...validateLocationText(next.location), ...validateDateRange(next.startDate, next.endDate), ...validateNotes(next.notes)]);
  const locChanged = next.location !== cur.query;
  const refetch = locChanged || next.startDate !== cur.startDate || next.endDate !== cur.endDate;
  const loc = locChanged
    ? await resolveLocation({ q: next.location, lat: num(b.lat), lon: num(b.lon), name: b.name, country: b.country })
    : { name: cur.locationName, country: cur.country, lat: cur.latitude, lon: cur.longitude, label: cur.locationName };
  const days = refetch ? await getDailyRange(loc.lat, loc.lon, next.startDate, next.endDate) : null;
  res.json({ record: repo.updateRecord(id, toRow(next, loc), days), resolvedAs: loc.label });
}));

app.patch('/api/records/:id/days/:date', h(async (req, res) => {
  const id = Number(req.params.id);
  if (!repo.getRecord(id)) throw new NotFoundError('That record no longer exists.');
  const b = req.body || {};
  assertValid(validateDayValues({ tempMax: b.tempMax, tempMin: b.tempMin, precipitation: b.precipitation }));
  const rec = repo.updateDay(id, req.params.date, b);
  if (!rec) throw new NotFoundError(`${req.params.date} is not part of this record.`);
  res.json({ record: rec });
}));

app.delete('/api/records/:id', h(async (req, res) => {
  if (!repo.deleteRecord(Number(req.params.id))) throw new NotFoundError('That record no longer exists.');
  res.status(204).end();
}));

app.use('/api', (_req, res) => res.status(404).json({ error: 'Unknown API route.' }));

const dist = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'client', 'dist');
if (fs.existsSync(dist)) {
  app.use(express.static(dist));
  app.get('*', (_req, res) => res.sendFile(path.join(dist, 'index.html')));
}

app.use((err, _req, res, _next) => {
  if (err instanceof AppError) return res.status(err.status).json({ error: err.message, details: err.details });
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Request body is not valid JSON.' });
  console.error(err);
  res.status(500).json({ error: 'Something went wrong on our side. Please try again.' });
});

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT) || 4000;
  app.listen(port, () => console.log(`Skyline API ready → http://localhost:${port}${fs.existsSync(dist) ? '  (serving built UI)' : ''}`));
}
