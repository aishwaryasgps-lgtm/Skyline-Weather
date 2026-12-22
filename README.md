# 🌤️ Skyline — weather you can plan around

**Full-stack submission (Tech Assessment #1 Frontend + #2 Backend)** for the PM Accelerator *AI Engineer Intern* assessment.
Built by **Aishwarya Dhotre** · React + Vite · Node/Express · SQLite · 5 public APIs · no API key required to run.

> Demo video: `<paste your viewable URL here>`

## What it does

**Live weather (Assessment 1)**
- Search by **city, postal code, landmark, address or `lat, lon`** — with fuzzy autocomplete (Open-Meteo + OpenStreetMap Nominatim fallback for landmarks and zip codes).
- **"My location"** button using the browser Geolocation API (with clear messages when permission is denied or times out).
- Current conditions, feels-like, humidity, wind and gusts, pressure, cloud cover, UV, sunrise/sunset, **air quality (US AQI)**.
- **Next-24-hours** strip and a **5-day forecast** with a temperature-range bar per day.
- **"Worth knowing before you go"** — turns raw numbers into travel advice you might not think of: time difference at the destination, umbrella, UV, air-quality alerts, "feels like" gaps, daily temperature swings, gusts, heat+humidity, ice, big changes mid-week, daylight length.
- **Compare trips**: tick *Compare* on 2–3 saved trips for a side-by-side table (best value highlighted per row) and an overlaid daily-temperature chart.
- The **whole interface re-themes to the live sky** (clear, night, rain, snow, storm, fog…). °C/°F toggle, recent searches, skeleton loaders, keyboard-accessible, responsive from phone to desktop, reduced-motion friendly.
- **Graceful errors**: place not found (with suggestions), invalid coordinates, upstream API down/timeout, offline server, geolocation denied — each with a retry path. Optional data (air quality, map, wiki, videos) fails independently without breaking the page.

**Trip planner with persistence (Assessment 2)**
| Requirement | Implementation |
|---|---|
| **Create** | Location + date range → validate → geocode → pull daily high/low/mean/rain (history from the Open-Meteo *archive*, recent/upcoming days from the *forecast*) → store in SQLite |
| **Read** | List everything saved (shared by all users), filter by place/note, per-record summary stats, sparkline and daily table; `GET /api/records/:id` |
| **Update** | Edit location, dates and notes; temperatures are re-fetched automatically when location or dates change |
| **Update (per day)** | Click *Edit* on any row of a record's daily table to correct the high, low or rain by hand (mean is recomputed, row is marked *edited*). Values are range-checked (−90…60 °C, low ≤ high, 0…2000 mm) |
| **Delete** | Per-record delete with confirmation; child rows removed by `ON DELETE CASCADE` |
| **Validation** | Real calendar dates (rejects `2025-02-30`), start ≤ end, ≥ 1940, ≤ 16 days ahead, ≤ 60-day span, location must resolve (fuzzy match; ambiguous input uses the best match and tells you what it resolved to), coordinate ranges, notes length, same rules client-side and server-side |
| **API integration** | **Maps** (OpenStreetMap embed, optional official Google Maps embed + deep link), **YouTube** videos (optional key; falls back to a search link), **Wikipedia** summary, **air quality** |
| **Export** | **JSON, CSV, XML, Markdown, PDF** — all records or a single record. CSV cells are protected against spreadsheet formula injection |

## Architecture

```
client/  React 18 + Vite (plain JS, no Python/Java front-end frameworks)
server/  Express REST API ─┬─ better-sqlite3  (records + daily_temps, FK cascade, CHECK constraints)
                           ├─ Open-Meteo: forecast · archive · air-quality · geocoding
                           ├─ Nominatim (landmarks, postal codes, reverse geocode)
                           └─ Wikipedia · YouTube Data API (opt.) · Google Maps Embed (opt.)
```


## Run it

Requires **Node ≥ 20.6**.

```bash
npm run install:all     # installs root, server and client deps
npm run dev             # API on :4000, UI on http://localhost:5173
```
Production-style single server:
```bash
npm run build && npm start      # http://localhost:4000 serves UI + API
npm test                        # 6 backend tests (validation, CRUD, exports, API errors)
```
Optional keys: copy `.env.example` to `server/.env` and fill in `YOUTUBE_API_KEY` / `GOOGLE_MAPS_API_KEY`.
Package list: see `requirements.txt` (and the two `package.json` files).

## REST API

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/weather?q=` or `?lat=&lon=` | current + hourly + 5-day + AQI |
| GET | `/api/geocode?q=` | fuzzy location suggestions |
| GET | `/api/extras?lat=&lon=&name=&country=` | map, Wikipedia, YouTube |
| POST | `/api/records` | create `{location, startDate, endDate, notes?}` |
| GET | `/api/records[?search=]` · `/api/records/:id` | read |
| PUT | `/api/records/:id` | update |
| PATCH | `/api/records/:id/days/:date` | correct one day's high / low / rain |
| DELETE | `/api/records/:id` | delete |
| GET | `/api/records/export?format=json\|csv\|xml\|md\|pdf[&ids=1,2]` | export |

## Personalise before submitting
Edit `client/src/config.js` — your name, GitHub/LinkedIn links and the exact PM Accelerator description from their LinkedIn page (shown in the app footer).

## Submission checklist
- [ ] Repo is **public** (or add `community@pmaccelerator.io` and `hr@pmaccelerator.io` as collaborators)
- [ ] State in the Google form that **both Assessment 1 and 2** are complete
- [ ] Demo video link added at the top of this README
- [ ] Submit within 7 days (10 for dual-role)
