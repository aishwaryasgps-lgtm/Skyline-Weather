import { aqiBand, buildInsights, clockLabel, compass, dateLabel, dayLabel, hhmm, hourLabel, rain, rainUnit, temp, uvBand, wind, windUnit, wmo } from '../utils.js';

export default function Weather({ data, unit }) {
  const { location: loc, weather: w } = data;
  const c = w.current, d = w.daily;
  const cond = wmo(c.weather_code, c.is_day);
  const aqi = w.airQuality?.us_aqi;
  const band = aqiBand(aqi);

  const start = Math.max(0, w.hourly.time.findIndex((t) => t >= `${c.time.slice(0, 13)}:00`));
  const hours = w.hourly.time.slice(start, start + 24).map((t, i) => ({
    t, temp: w.hourly.temperature_2m[start + i], pop: w.hourly.precipitation_probability[start + i],
    code: w.hourly.weather_code[start + i], day: w.hourly.is_day[start + i],
  }));
  const insights = buildInsights(w, unit);

  return (
    <div className="stack">
      <section className="hero" aria-live="polite">
        <div className="hero-main">
          <p className="where">{loc.name}</p>
          <p className="sub">{[loc.admin, loc.country].filter(Boolean).join(', ')} · {clockLabel(c.time)} local time</p>
          <div className="big"><span className="num">{temp(c.temperature_2m, unit)}</span><span className="deg">°{unit}</span></div>
          <p className="cond">{cond.label}</p>
          <p className="sub">Feels like {temp(c.apparent_temperature, unit)}° · High {temp(d.temperature_2m_max[0], unit)}° · Low {temp(d.temperature_2m_min[0], unit)}°</p>
        </div>
        <div className="hero-icon" role="img" aria-label={cond.label}>{cond.icon}</div>
      </section>

      <section className="card">
        <h2>Worth knowing before you go</h2>
        <ul className="insights">
          {insights.map((i) => (
            <li key={i.title}><span aria-hidden="true">{i.icon}</span><div><strong>{i.title}</strong><p>{i.text}</p></div></li>
          ))}
        </ul>
      </section>

      <section className="card">
        <h2>Next 24 hours</h2>
        <div className="hourly" tabIndex={0} aria-label="Hourly forecast, scrollable">
          {hours.map((h, i) => (
            <div key={h.t} className="hour">
              <span>{i === 0 ? 'Now' : hourLabel(h.t)}</span>
              <span className="ico" aria-hidden="true">{wmo(h.code, h.day).icon}</span>
              <strong>{temp(h.temp, unit)}°</strong>
              <span className="pop">{h.pop ?? 0}%</span>
            </div>
          ))}
        </div>
      </section>

      <section className="card">
        <h2>5-day forecast</h2>
        <ul className="days">
          {d.time.map((t, i) => {
            const x = wmo(d.weather_code[i], 1);
            const lo = Math.min(...d.temperature_2m_min), hi = Math.max(...d.temperature_2m_max);
            const left = ((d.temperature_2m_min[i] - lo) / (hi - lo || 1)) * 100;
            const width = Math.max(8, ((d.temperature_2m_max[i] - d.temperature_2m_min[i]) / (hi - lo || 1)) * 100);
            return (
              <li key={t}>
                <span className="dn"><strong>{dayLabel(t, i)}</strong><small>{dateLabel(t)}</small></span>
                <span className="ico" role="img" aria-label={x.label}>{x.icon}</span>
                <span className="dl">{x.label}<small>{d.precipitation_probability_max[i] ?? 0}% rain</small></span>
                <span className="lo">{temp(d.temperature_2m_min[i], unit)}°</span>
                <span className="bar" aria-hidden="true"><i style={{ left: `${left}%`, width: `${Math.min(width, 100 - left)}%` }} /></span>
                <span className="hi">{temp(d.temperature_2m_max[i], unit)}°</span>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="card">
        <h2>Conditions in detail</h2>
        <dl className="grid">
          <Stat k="Humidity" v={`${c.relative_humidity_2m}%`} />
          <Stat k="Wind" v={`${wind(c.wind_speed_10m, unit)} ${windUnit(unit)} ${compass(c.wind_direction_10m)}`} sub={`gusts ${wind(c.wind_gusts_10m, unit)}`} />
          <Stat k="Pressure" v={`${Math.round(c.pressure_msl)} hPa`} />
          <Stat k="Cloud cover" v={`${c.cloud_cover}%`} />
          <Stat k="Precipitation" v={`${rain(c.precipitation, unit)} ${rainUnit(unit)}`} sub="right now" />
          <Stat k="UV index" v={Math.round(d.uv_index_max[0])} sub={uvBand(d.uv_index_max[0])} />
          <Stat k="Sunrise" v={hhmm(d.sunrise[0])} />
          <Stat k="Sunset" v={hhmm(d.sunset[0])} />
          <Stat k="Air quality" v={aqi ?? '–'} sub={band.label} tone={band.tone} />
        </dl>
      </section>
    </div>
  );
}

const Stat = ({ k, v, sub, tone }) => (
  <div className={`stat ${tone ? `tone-${tone}` : ''}`}><dt>{k}</dt><dd>{v}</dd>{sub && <small>{sub}</small>}</div>
);
