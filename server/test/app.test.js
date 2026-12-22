import { test } from 'node:test';
import assert from 'node:assert/strict';
process.env.DB_FILE = ':memory:';

const { validateDateRange, validateLocationText, parseCoordinates, addDays, todayISO } = await import('../src/validators.js');
const repo = await import('../src/records.js');
const { toCSV, toXML, toMarkdown, toJSON } = await import('../src/exporters.js');
const { app } = await import('../src/index.js');

const days = [
  { date: '2025-01-01', tempMax: 10, tempMin: 2, tempMean: 6, precipitation: 0, weatherCode: 3, kind: 'observed' },
  { date: '2025-01-02', tempMax: 12.5, tempMin: 3, tempMean: 7, precipitation: 1.2, weatherCode: 61, kind: 'observed' },
];
const rec = { query: 'Paris', locationName: 'Paris', country: 'France', latitude: 48.85, longitude: 2.35, startDate: '2025-01-01', endDate: '2025-01-02', notes: '=cmd|evil' };

test('date validation', () => {
  assert.deepEqual(validateDateRange('2025-01-01', '2025-01-05'), []);
  assert.match(validateDateRange('2025-02-30', '2025-03-01')[0], /real date/);
  assert.match(validateDateRange('2025-03-05', '2025-03-01').join(), /on or after/);
  assert.match(validateDateRange('1900-01-01', '1900-01-02').join(), /earlier than/);
  assert.match(validateDateRange(todayISO(), addDays(todayISO(), 40)).join(), /forecasts only reach/);
  assert.match(validateDateRange('2024-01-01', '2024-06-01').join(), /limited to/);
});

test('location + coordinate parsing', () => {
  assert.ok(validateLocationText('a').length);
  assert.deepEqual(validateLocationText('Mumbai'), []);
  assert.deepEqual(parseCoordinates('19.07, 72.87'), { lat: 19.07, lon: 72.87 });
  assert.equal(parseCoordinates('Mumbai'), null);
  assert.throws(() => parseCoordinates('91, 20'), /out of range/);
});

test('CRUD in the repository', () => {
  const created = repo.createRecord(rec, days);
  assert.equal(created.days.length, 2);
  assert.ok(Math.abs(created.summary.avgHigh - 11.25) < 0.06);
  assert.equal(repo.listRecords({ search: 'pari' }).length, 1);
  const updated = repo.updateRecord(created.id, { ...rec, notes: 'trip' }, null);
  assert.equal(updated.notes, 'trip');
  assert.equal(updated.days.length, 2, 'temperatures kept when not refetched');
  assert.ok(repo.deleteRecord(created.id));
  assert.equal(repo.getRecord(created.id), null);
});

test('manual day edits', async () => {
  const { validateDayValues } = await import('../src/validators.js');
  const c = repo.createRecord(rec, days);
  assert.deepEqual(validateDayValues({ tempMax: 10, tempMin: 2, precipitation: 0 }), []);
  assert.ok(validateDayValues({ tempMax: 1, tempMin: 5, precipitation: 0 }).length, 'low above high rejected');
  assert.ok(validateDayValues({ tempMax: 'hot', tempMin: 5, precipitation: 0 }).length, 'non-numbers rejected');
  const u = repo.updateDay(c.id, '2025-01-01', { tempMax: 20, tempMin: 10, precipitation: 3 });
  const day = u.days.find((d) => d.date === '2025-01-01');
  assert.equal(day.tempMean, 15); assert.equal(day.kind, 'edited');
  assert.equal(repo.updateDay(c.id, '2030-01-01', { tempMax: 1, tempMin: 0, precipitation: 0 }), null);
  const server = app.listen(0);
  try {
    const r = await fetch(`http://127.0.0.1:${server.address().port}/api/records/${c.id}/days/2025-01-01`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ tempMax: 1, tempMin: 5, precipitation: 0 }) });
    assert.equal(r.status, 400);
  } finally { server.close(); }
});

test('exports', () => {
  const r = { ...rec, id: 1, days: days.map((d) => ({ ...d, condition: 'Rain' })), summary: {} };
  assert.match(toCSV([r]).split('\r\n')[1], /'=cmd\|evil/, 'formula injection neutralised');
  assert.match(toXML([r]), /<weatherRecords/);
  assert.match(toMarkdown([r]), /\| Date \| Max/);
  assert.equal(JSON.parse(toJSON([r])).count, 1);
});

test('API validates before touching the network', async () => {
  const server = app.listen(0);
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    const bad = await fetch(`${base}/api/records`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ location: 'Paris', startDate: '2025-05-10', endDate: '2025-05-01' }) });
    assert.equal(bad.status, 400);
    assert.match((await bad.json()).error, /on or after/);
    assert.equal((await fetch(`${base}/api/records/9999`)).status, 404);
    assert.equal((await fetch(`${base}/api/records/export?format=exe`)).status, 400);
    const pdf = await fetch(`${base}/api/records/export?format=pdf`);
    assert.equal(pdf.headers.get('content-type'), 'application/pdf');
    assert.equal((await fetch(`${base}/api/weather?lat=120&lon=5`)).status, 400);
  } finally { server.close(); }
});
