import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from './api.js';
import { wmo } from './utils.js';
import SearchBar from './components/SearchBar.jsx';
import Weather from './components/Weather.jsx';
import Extras from './components/Extras.jsx';
import Planner from './components/Planner.jsx';
import About from './components/About.jsx';

const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
const QUICK = ['Tokyo', 'Reykjavik', 'Cape Town', 'Lima'];

const GEO_ERRORS = {
  1: 'Location access is blocked. Allow it in your browser settings, or search for a place instead.',
  2: "We couldn't work out your position. Try again, or search for a place.",
  3: 'Finding your position took too long. Try again, or search for a place.',
};

export default function App() {
  const [tab, setTab] = useState('weather');
  const [unit, setUnit] = useState(() => read('unit', 'C'));
  const [recent, setRecent] = useState(() => read('recent', []));
  const [state, setState] = useState({ status: 'idle', data: null, error: null });
  const last = useRef(null);

  const load = useCallback(async (params) => {
    last.current = params;
    setState((s) => ({ ...s, status: 'loading', error: null }));
    try {
      const data = await api.weather(params);
      setState({ status: 'ready', data, error: null });
      setRecent((prev) => {
        const l = data.location;
        const next = [{ label: l.label, name: l.name, country: l.country, lat: l.lat, lon: l.lon }, ...prev.filter((p) => p.label !== l.label)].slice(0, 4);
        write('recent', next);
        return next;
      });
    } catch (e) {
      setState((s) => ({ status: 'error', data: s.data, error: e.message }));
    }
  }, []);

  const locate = useCallback(() => {
    if (!navigator.geolocation) return setState((s) => ({ ...s, status: 'error', error: "This browser can't share your location. Search for a place instead." }));
    setState((s) => ({ ...s, status: 'loading', error: null }));
    navigator.geolocation.getCurrentPosition(
      (p) => load({ lat: +p.coords.latitude.toFixed(4), lon: +p.coords.longitude.toFixed(4) }),
      (err) => setState((s) => ({ ...s, status: 'error', error: GEO_ERRORS[err.code] || GEO_ERRORS[2] })),
      { timeout: 10000, maximumAge: 300000 },
    );
  }, [load]);

  useEffect(() => { if (recent[0]) load({ lat: recent[0].lat, lon: recent[0].lon, name: recent[0].name, country: recent[0].country }); }, []);
  useEffect(() => write('unit', unit), [unit]);

  const c = state.data?.weather.current;
  useEffect(() => {
    const theme = c ? wmo(c.weather_code, c.is_day).theme : 'clear';
    const night = c ? !c.is_day : false;
    document.body.className = `t-${theme}${night ? ' night' : ''}`;
  }, [c]);

  const open = (r) => { setTab('weather'); load({ lat: r.latitude, lon: r.longitude, name: r.locationName, country: r.country }); };
  const busy = state.status === 'loading';

  return (
    <div className="app">
      <header className="top">
        <a className="brand" href="/" aria-label="Skyline home"><span aria-hidden="true">🌤️</span> Skyline</a>
        <nav aria-label="Sections">
          <button className={tab === 'weather' ? 'on' : ''} onClick={() => setTab('weather')}>Weather</button>
          <button className={tab === 'planner' ? 'on' : ''} onClick={() => setTab('planner')}>Trip planner</button>
        </nav>
        <div className="seg" role="group" aria-label="Temperature unit">
          {['C', 'F'].map((u) => <button key={u} className={unit === u ? 'on' : ''} aria-pressed={unit === u} onClick={() => setUnit(u)}>°{u}</button>)}
        </div>
      </header>

      <main>
        {tab === 'weather' ? (
          <>
            <SearchBar onSearch={load} onLocate={locate} busy={busy} recent={recent} />
            {state.error && (
              <div className="banner" role="alert">
                <p>{state.error}</p>
                {last.current && <button className="btn sm" onClick={() => load(last.current)}>Try again</button>}
              </div>
            )}
            {busy && !state.data && <div className="skeleton tall" aria-label="Loading weather" />}
            {state.data && (
              <div className={busy ? 'dim' : ''}>
                <Weather data={state.data} unit={unit} />
                <Extras location={state.data.location} />
              </div>
            )}
            {!state.data && !busy && (
              <section className="welcome">
                <h1>Where are you headed?</h1>
                <p>Search any city, postal code or landmark, or let Skyline find you. You'll get live conditions, a 5-day outlook and the things worth packing for.</p>
                <div className="chips">{QUICK.map((q) => <button key={q} className="chip" onClick={() => load({ q })}>{q}</button>)}</div>
              </section>
            )}
          </>
        ) : (
          <Planner unit={unit} onOpen={open} />
        )}
      </main>
      <About />
    </div>
  );
}
