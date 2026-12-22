import db from './db.js';
import { describeCode } from './wmo.js';

const insRecord = db.prepare(`INSERT INTO records (query, location_name, country, latitude, longitude, start_date, end_date, notes)
  VALUES (@query, @locationName, @country, @latitude, @longitude, @startDate, @endDate, @notes)`);
const insDay = db.prepare(`INSERT INTO daily_temps (record_id, date, temp_max, temp_min, temp_mean, precipitation, weather_code, kind)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?)`);
const delDays = db.prepare('DELETE FROM daily_temps WHERE record_id = ?');
const updRecord = db.prepare(`UPDATE records SET query=@query, location_name=@locationName, country=@country, latitude=@latitude,
  longitude=@longitude, start_date=@startDate, end_date=@endDate, notes=@notes, updated_at=datetime('now') WHERE id=@id`);

const dayRow = (r) => ({
  date: r.date, tempMax: r.temp_max, tempMin: r.temp_min, tempMean: r.temp_mean,
  precipitation: r.precipitation, weatherCode: r.weather_code, condition: describeCode(r.weather_code), kind: r.kind,
});
const avg = (xs) => { const v = xs.filter((x) => x != null); return v.length ? +(v.reduce((a, b) => a + b, 0) / v.length).toFixed(1) : null; };

function shape(row, days) {
  const d = days.map(dayRow);
  return {
    id: row.id, query: row.query, locationName: row.location_name, country: row.country,
    latitude: row.latitude, longitude: row.longitude, startDate: row.start_date, endDate: row.end_date,
    notes: row.notes, createdAt: row.created_at, updatedAt: row.updated_at, days: d,
    summary: {
      avgHigh: avg(d.map((x) => x.tempMax)), avgLow: avg(d.map((x) => x.tempMin)),
      maxHigh: d.length ? Math.max(...d.map((x) => x.tempMax ?? -Infinity)) : null,
      minLow: d.length ? Math.min(...d.map((x) => x.tempMin ?? Infinity)) : null,
      totalPrecip: +d.reduce((a, x) => a + (x.precipitation || 0), 0).toFixed(1),
    },
  };
}

const storeDays = (id, days) => days.forEach((d) => insDay.run(id, d.date, d.tempMax, d.tempMin, d.tempMean, d.precipitation, d.weatherCode, d.kind));

export function getRecord(id) {
  const row = db.prepare('SELECT * FROM records WHERE id = ?').get(id);
  if (!row) return null;
  return shape(row, db.prepare('SELECT * FROM daily_temps WHERE record_id = ? ORDER BY date').all(id));
}

export function listRecords({ search = '', ids = null } = {}) {
  let sql = 'SELECT * FROM records';
  const where = [], args = [];
  if (search) { where.push('(location_name LIKE ? OR query LIKE ? OR country LIKE ? OR notes LIKE ?)'); args.push(...Array(4).fill(`%${search}%`)); }
  if (ids?.length) { where.push(`id IN (${ids.map(() => '?').join(',')})`); args.push(...ids); }
  if (where.length) sql += ` WHERE ${where.join(' AND ')}`;
  sql += ' ORDER BY created_at DESC, id DESC';
  return db.prepare(sql).all(...args).map((r) => shape(r, db.prepare('SELECT * FROM daily_temps WHERE record_id = ? ORDER BY date').all(r.id)));
}

export const createRecord = (rec, days) =>
  getRecord(db.transaction(() => { const id = insRecord.run(rec).lastInsertRowid; storeDays(id, days); return id; })());

export function updateRecord(id, rec, days ) {
  db.transaction(() => {
    updRecord.run({ ...rec, id });
    if (days) { delDays.run(id); storeDays(id, days); }
  })();
  return getRecord(id);
}

const updDay = db.prepare(`UPDATE daily_temps SET temp_max=@tempMax, temp_min=@tempMin, temp_mean=@tempMean, precipitation=@precipitation, kind='edited'
  WHERE record_id=@id AND date=@date`);

export function updateDay(id, date, { tempMax, tempMin, precipitation }) {
  const tempMean = +((tempMax + tempMin) / 2).toFixed(1);
  if (!updDay.run({ id, date, tempMax, tempMin, tempMean, precipitation }).changes) return null;
  db.prepare("UPDATE records SET updated_at = datetime('now') WHERE id = ?").run(id);
  return getRecord(id);
}

export const deleteRecord = (id) => db.prepare('DELETE FROM records WHERE id = ?').run(id).changes > 0;
