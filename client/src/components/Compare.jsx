import { dateLabel, rain, rainUnit, temp } from '../utils.js';

const COLORS = ['#ffd36b', '#8fd3ff', '#ff9ecb'];
const ROWS = [
  ['Average high', (s, u) => `${temp(s.avgHigh, u)}°`, (r) => r.summary.avgHigh, 'max'],
  ['Average low', (s, u) => `${temp(s.avgLow, u)}°`, (r) => r.summary.avgLow, 'max'],
  ['Hottest day', (s, u) => `${temp(s.maxHigh, u)}°`, (r) => r.summary.maxHigh, 'max'],
  ['Coldest night', (s, u) => `${temp(s.minLow, u)}°`, (r) => r.summary.minLow, 'min'],
  ['Total rain', (s, u) => `${rain(s.totalPrecip, u)} ${rainUnit(u)}`, (r) => r.summary.totalPrecip, 'min'],
];

function Chart({ records, unit }) {
  const series = records.map((r) => r.days.map((d) => temp(d.tempMean, unit)));
  const all = series.flat().filter(Number.isFinite);
  if (!all.length) return null;
  const min = Math.min(...all), max = Math.max(...all), n = Math.max(...series.map((s) => s.length));
  const x = (i) => 36 + (n < 2 ? 0 : (i / (n - 1)) * 350), y = (v) => 140 - ((v - min) / (max - min || 1)) * 120;
  return (
    <svg className="cmpchart" viewBox="0 0 400 170" role="img" aria-label="Daily mean temperature for each trip, by day of trip">
      {[min, (min + max) / 2, max].map((v) => (
        <g key={v}><line x1="36" x2="390" y1={y(v)} y2={y(v)} className="gl" /><text x="30" y={y(v) + 4} textAnchor="end">{Math.round(v)}°</text></g>
      ))}
      {series.map((s, k) => (
        <path key={k} d={s.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ')} stroke={COLORS[k]} className="ln" />
      ))}
      <text x="36" y="162" className="ax">Day 1</text><text x="390" y="162" textAnchor="end" className="ax">Day {n}</text>
    </svg>
  );
}

export default function Compare({ records, unit, onClear }) {
  const warm = [...records].sort((a, b) => b.summary.avgHigh - a.summary.avgHigh)[0];
  const dry = [...records].sort((a, b) => a.summary.totalPrecip - b.summary.totalPrecip)[0];
  return (
    <section className="card compare">
      <div className="row between wrap"><h2>Side by side</h2><button className="btn sm" onClick={onClear}>Clear comparison</button></div>
      <p className="muted">
        {warm.locationName} is the warmest on average ({temp(warm.summary.avgHigh, unit)}° highs){dry.id !== warm.id || records.length > 1 ? `; ${dry.locationName} is the driest (${rain(dry.summary.totalPrecip, unit)} ${rainUnit(unit)} in total)` : ''}.
        Trips differ in length and season, so compare averages rather than totals if the ranges aren't the same.
      </p>
      <div className="tablewrap"><table className="cmp">
        <thead><tr><th></th>{records.map((r, k) => (
          <th key={r.id}><span className="dot" style={{ background: COLORS[k] }} />{r.locationName}<small>{dateLabel(r.startDate)} – {dateLabel(r.endDate)} · {r.days.length}d</small></th>
        ))}</tr></thead>
        <tbody>{ROWS.map(([label, fmt, val, best]) => {
          const vals = records.map(val), target = best === 'max' ? Math.max(...vals) : Math.min(...vals);
          return <tr key={label}><th scope="row">{label}</th>{records.map((r, i) => <td key={r.id} className={records.length > 1 && vals[i] === target ? 'best' : ''}>{fmt(r.summary, unit)}</td>)}</tr>;
        })}</tbody>
      </table></div>
      <Chart records={records} unit={unit} />
      <p className="muted hint">Highlighted cells mark the warmest or driest option in each row.</p>
    </section>
  );
}
