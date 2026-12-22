import { useEffect, useRef, useState } from 'react';
import { api } from '../api.js';

export default function SearchBar({ onSearch, onLocate, busy, recent }) {
  const [value, setValue] = useState('');
  const [items, setItems] = useState([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const box = useRef(null);

  useEffect(() => {
    const q = value.trim();
    if (q.length < 3) { setItems([]); return; }
    const ctl = new AbortController();
    const t = setTimeout(async () => {
      try { setItems((await api.geocode(q, ctl.signal)).results); setActive(-1); } catch {}
    }, 300);
    return () => { clearTimeout(t); ctl.abort(); };
  }, [value]);

  useEffect(() => {
    const close = (e) => { if (!box.current?.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  const pick = (s) => { setValue(s.label); setOpen(false); onSearch({ lat: s.lat, lon: s.lon, name: s.name, country: s.country }); };
  const submit = (e) => {
    e.preventDefault();
    if (active >= 0 && items[active]) return pick(items[active]);
    setOpen(false);
    onSearch({ q: value.trim() });
  };
  const onKey = (e) => {
    if (!open || !items.length) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => (a + 1) % items.length); }
    if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => (a <= 0 ? items.length - 1 : a - 1)); }
    if (e.key === 'Escape') setOpen(false);
  };

  return (
    <div className="search" ref={box}>
      <form onSubmit={submit} role="search">
        <label className="sr" htmlFor="loc">Location</label>
        <input
          id="loc" value={value} autoComplete="off" spellCheck="false" onKeyDown={onKey}
          onChange={(e) => { setValue(e.target.value); setOpen(true); }} onFocus={() => setOpen(true)}
          placeholder="City, postal code, landmark or lat, lon"
          role="combobox" aria-expanded={open && items.length > 0} aria-controls="suggest"
        />
        <button type="submit" className="btn primary" disabled={busy || value.trim().length < 2}>Search</button>
        <button type="button" className="btn" onClick={onLocate} disabled={busy} title="Use your device location">📍 My location</button>
      </form>
      {open && items.length > 0 && (
        <ul id="suggest" className="suggest" role="listbox">
          {items.map((s, i) => (
            <li key={`${s.lat},${s.lon}`} role="option" aria-selected={i === active} className={i === active ? 'on' : ''}
              onMouseDown={(e) => { e.preventDefault(); pick(s); }} onMouseEnter={() => setActive(i)}>
              <strong>{s.name}</strong><span>{[s.admin, s.country].filter(Boolean).join(', ')}</span>
            </li>
          ))}
        </ul>
      )}
      {recent.length > 0 && (
        <div className="chips" aria-label="Recent searches">
          {recent.map((r) => (
            <button key={r.label} className="chip" onClick={() => { setValue(r.label); onSearch({ lat: r.lat, lon: r.lon, name: r.name, country: r.country }); }}>{r.name}</button>
          ))}
        </div>
      )}
    </div>
  );
}
