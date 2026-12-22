import { useCallback, useEffect, useMemo, useState } from 'react';
import { api } from '../api.js';
import { addDays, dateLabel, temp, todayISO, wmo, rain, rainUnit } from '../utils.js';
import Compare from './Compare.jsx';

const MIN = '1940-01-01', SPAN = 60, AHEAD = 16;
const FORMATS = [['json', 'JSON'], ['csv', 'CSV'], ['xml', 'XML'], ['md', 'Markdown'], ['pdf', 'PDF']];

function check({ location, startDate, endDate, notes }) {
  const e = [];
  if (location.trim().length < 2) e.push('Enter a location: city, postal code, landmark or "lat, lon".');
  if (!startDate || !endDate) e.push('Choose a start and end date.');
  else {
    if (startDate < MIN) e.push('Start date cannot be before 1940.');
    if (endDate < startDate) e.push('End date must be on or after the start date.');
    else if ((Date.parse(endDate) - Date.parse(startDate)) / 864e5 + 1 > SPAN) e.push(`Pick a range of ${SPAN} days or fewer.`);
    if (endDate > addDays(todayISO(), AHEAD)) e.push(`Forecasts only reach ${AHEAD} days ahead.`);
  }
  if (notes.length > 500) e.push('Notes are limited to 500 characters.');
  return e;
}

function Sparkline({ days, unit }) {
  if (days.length < 2) return null;
  const hi = days.map((d) => temp(d.tempMax, unit)), lo = days.map((d) => temp(d.tempMin, unit));
  const all = [...hi, ...lo].filter(Number.isFinite), min = Math.min(...all), max = Math.max(...all);
  const x = (i) => 4 + (i / (days.length - 1)) * 192, y = (v) => 44 - ((v - min) / (max - min || 1)) * 38;
  const line = (arr) => arr.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
  return (
    <svg className="spark" viewBox="0 0 200 48" role="img" aria-label={`Highs ${Math.max(...hi)}° to lows ${Math.min(...lo)}°`} preserveAspectRatio="none">
      <path d={line(hi)} className="hi" /><path d={line(lo)} className="lo" />
    </svg>
  );
}

function Form({ initial, onSubmit, submitLabel, busy, onCancel, error }) {
  const [f, setF] = useState(initial);
  const [touched, setTouched] = useState(false);
  const problems = useMemo(() => check(f), [f]);
  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e.target.value }));
  const max = addDays(todayISO(), AHEAD);
  return (
    <form className="form" noValidate onSubmit={(e) => { e.preventDefault(); setTouched(true); if (!problems.length) onSubmit(f); }}>
      <label>Location<input value={f.location} onChange={set('location')} placeholder="Kyoto, 94103, Eiffel Tower, 35.68, 139.69" /></label>
      <label>From<input type="date" min={MIN} max={max} value={f.startDate} onChange={set('startDate')} /></label>
      <label>To<input type="date" min={f.startDate || MIN} max={max} value={f.endDate} onChange={set('endDate')} /></label>
      <label className="wide">Notes <small>(optional)</small><textarea rows={2} maxLength={500} value={f.notes} onChange={set('notes')} placeholder="Why you're checking: wedding, hiking trip, relocation…" /></label>
      {(touched && problems.length > 0 || error) && (
        <ul className="errors wide" role="alert">{(error ? [error] : problems).map((p) => <li key={p}>{p}</li>)}</ul>
      )}
      <div className="wide row">
        <button className="btn primary" disabled={busy}>{busy ? 'Working…' : submitLabel}</button>
        {onCancel && <button type="button" className="btn" onClick={onCancel}>Cancel</button>}
      </div>
    </form>
  );
}

const fromUnit = (v, unit) => (unit === 'F' ? ((v - 32) * 5) / 9 : v);

function DayRow({ d, unit, onSave }) {
  const [edit, setEdit] = useState(false);
  const [v, setV] = useState({});
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const start = () => { setV({ hi: temp(d.tempMax, unit), lo: temp(d.tempMin, unit), rain: rain(d.precipitation, unit) }); setErr(''); setEdit(true); };
  const save = async () => {
    const hi = Number(v.hi), lo = Number(v.lo), pr = Number(v.rain);
    if ([hi, lo, pr].some((x) => !Number.isFinite(x))) return setErr('Numbers only.');
    setBusy(true);
    try { await onSave(d.date, { tempMax: fromUnit(hi, unit), tempMin: fromUnit(lo, unit), precipitation: unit === 'F' ? pr * 25.4 : pr }); setEdit(false); }
    catch (e) { setErr(e.message); } finally { setBusy(false); }
  };
  const num = (k) => <input className="cell" type="number" step="any" aria-label={k} value={v[k]} onChange={(e) => setV((p) => ({ ...p, [k]: e.target.value }))} />;
  if (!edit) {
    return (
      <tr>
        <td>{dateLabel(d.date)}{d.kind === 'forecast' && <em> forecast</em>}{d.kind === 'edited' && <em> edited</em>}</td>
        <td>{temp(d.tempMax, unit)}°</td><td>{temp(d.tempMin, unit)}°</td><td>{temp(d.tempMean, unit)}°</td>
        <td>{rain(d.precipitation, unit)} {rainUnit(unit)}</td><td>{wmo(d.weatherCode).icon} {d.condition}</td>
        <td><button className="link" onClick={start}>Edit</button></td>
      </tr>
    );
  }
  return (
    <tr className="editing">
      <td>{dateLabel(d.date)}</td><td>{num('hi')}</td><td>{num('lo')}</td><td className="muted">auto</td><td>{num('rain')}</td>
      <td className="err">{err}</td>
      <td className="row"><button className="link" disabled={busy} onClick={save}>{busy ? '…' : 'Save'}</button><button className="link" onClick={() => setEdit(false)}>Cancel</button></td>
    </tr>
  );
}

function Card({ r, unit, onOpen, onChange, onDelete, onDay, picked, canPick, onPick }) {
  const [editing, setEditing] = useState(false);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const save = async (f) => {
    setBusy(true); setError('');
    try { await onChange(r.id, f); setEditing(false); } catch (e) { setError(e.message); } finally { setBusy(false); }
  };
  const s = r.summary;
  return (
    <li className="rec">
      <header>
        <div>
          <h3>{r.locationName}{r.country && <small>, {r.country}</small>}</h3>
          <p className="muted">{dateLabel(r.startDate)} – {dateLabel(r.endDate)}, {r.endDate.slice(0, 4)} · {r.days.length} days</p>
        </div>
        <div className="row">
          <label className={`pick ${picked ? 'on' : ''}`}><input type="checkbox" checked={picked} disabled={!picked && !canPick} onChange={() => onPick(r.id)} /> Compare</label>
          <button className="btn sm" onClick={() => onOpen(r)}>Live weather</button>
          <button className="btn sm" onClick={() => setEditing((v) => !v)}>{editing ? 'Close' : 'Edit'}</button>
          <button className="btn sm danger" onClick={() => onDelete(r)}>Delete</button>
        </div>
      </header>
      {editing ? (<>
        <p className="muted hint">Changing the location or dates re-fetches temperatures and replaces any manual edits.</p>
        <Form initial={{ location: r.query, startDate: r.startDate, endDate: r.endDate, notes: r.notes }} submitLabel="Save changes" busy={busy} error={error} onSubmit={save} onCancel={() => setEditing(false)} />
      </>) : (
        <>
          <div className="recsum">
            <Sparkline days={r.days} unit={unit} />
            <dl>
              <div><dt>Avg high</dt><dd>{temp(s.avgHigh, unit)}°</dd></div>
              <div><dt>Avg low</dt><dd>{temp(s.avgLow, unit)}°</dd></div>
              <div><dt>Hottest</dt><dd>{temp(s.maxHigh, unit)}°</dd></div>
              <div><dt>Coldest</dt><dd>{temp(s.minLow, unit)}°</dd></div>
              <div><dt>Total rain</dt><dd>{rain(s.totalPrecip, unit)} {rainUnit(unit)}</dd></div>
            </dl>
          </div>
          {r.notes && <p className="note">“{r.notes}”</p>}
          <div className="row between">
            <button className="link" onClick={() => setOpen((v) => !v)} aria-expanded={open}>{open ? 'Hide daily table' : 'Show daily table'}</button>
            <span className="row">{FORMATS.map(([f, label]) => <a key={f} className="link" href={api.exportUrl(f, r.id)} download>{label}</a>)}</span>
          </div>
          {open && (
            <div className="tablewrap"><table>
              <thead><tr><th>Date</th><th>High</th><th>Low</th><th>Mean</th><th>Rain</th><th>Sky</th><th></th></tr></thead>
              <tbody>{r.days.map((d) => <DayRow key={`${d.date}-${d.tempMax}-${d.tempMin}-${d.precipitation}`} d={d} unit={unit} onSave={(date, vals) => onDay(r.id, date, vals)} />)}</tbody>
            </table></div>
          )}
        </>
      )}
    </li>
  );
}

export default function Planner({ unit, onOpen }) {
  const [records, setRecords] = useState([]);
  const [status, setStatus] = useState('loading');
  const [loadError, setLoadError] = useState('');
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);
  const [search, setSearch] = useState('');
  const [toast, setToast] = useState('');
  const [picked, setPicked] = useState([]);

  const load = useCallback(async (q = '') => {
    setStatus('loading'); setLoadError('');
    try { setRecords((await api.records.list(q)).records); setStatus('ready'); }
    catch (e) { setLoadError(e.message); setStatus('error'); }
  }, []);
  useEffect(() => { const t = setTimeout(() => load(search), 250); return () => clearTimeout(t); }, [search, load]);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(''), 3500); return () => clearTimeout(t); }, [toast]);

  const create = async (f) => {
    setBusy(true); setFormError('');
    try {
      const { record, resolvedAs } = await api.records.create(f);
      setRecords((p) => [record, ...p]);
      setToast(`Saved ${record.days.length} days for ${resolvedAs}.`);
    } catch (e) { setFormError(e.message); } finally { setBusy(false); }
  };
  const change = async (id, f) => {
    const { record, resolvedAs } = await api.records.update(id, f);
    setRecords((p) => p.map((r) => (r.id === id ? record : r)));
    setToast(`Updated — now showing ${resolvedAs}.`);
  };
  const editDay = async (id, date, vals) => {
    const { record } = await api.records.updateDay(id, date, vals);
    setRecords((p) => p.map((r) => (r.id === id ? record : r)));
    setToast(`Updated ${dateLabel(date)}.`);
  };
  const pick = (id) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : p.length < 3 ? [...p, id] : p));
  const remove = async (r) => {
    if (!window.confirm(`Delete the ${r.locationName} record (${r.startDate} – ${r.endDate})? This can't be undone.`)) return;
    try { await api.records.remove(r.id); setRecords((p) => p.filter((x) => x.id !== r.id)); setPicked((p) => p.filter((x) => x !== r.id)); setToast('Record deleted.'); }
    catch (e) { setToast(e.message); }
  };

  const t = todayISO();
  return (
    <div className="stack">
      <section className="card">
        <h2>Plan a trip with real temperatures</h2>
        <p className="muted">Pick a place and a date range. Skyline checks the location exists, pulls daily highs, lows and rain (history from the archive, upcoming days from the forecast) and saves it for you and anyone else using this app.</p>
        <Form key="new" initial={{ location: '', startDate: t, endDate: addDays(t, 6), notes: '' }} submitLabel="Check & save" busy={busy} error={formError} onSubmit={create} />
      </section>

      {picked.length >= 2 && <Compare records={picked.map((id) => records.find((r) => r.id === id)).filter(Boolean)} unit={unit} onClear={() => setPicked([])} />}
      {picked.length === 1 && <p className="muted hint">Tick “Compare” on one more saved trip (up to 3) to see them side by side.</p>}

      <section className="card">
        <div className="row between wrap">
          <h2>Saved look-ups <small>({records.length})</small></h2>
          <div className="row wrap">
            <input className="filter" type="search" placeholder="Filter by place or note" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Filter saved records" />
            <details className="menu"><summary className="btn sm">Export all ▾</summary>
              <div>{FORMATS.map(([f, label]) => <a key={f} href={api.exportUrl(f)} download>{label}</a>)}</div>
            </details>
          </div>
        </div>
        {status === 'loading' && <div className="skeleton" />}
        {status === 'error' && <p className="errors" role="alert">{loadError} <button className="link" onClick={() => load(search)}>Retry</button></p>}
        {status === 'ready' && records.length === 0 && <p className="muted empty">{search ? 'No saved look-ups match that filter.' : 'Nothing saved yet. Add your first trip above.'}</p>}
        <ul className="recs">{records.map((r) => <Card key={r.id} r={r} unit={unit} onOpen={onOpen} onChange={change} onDelete={remove} onDay={editDay} picked={picked.includes(r.id)} canPick={picked.length < 3} onPick={pick} />)}</ul>
      </section>
      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
  );
}
