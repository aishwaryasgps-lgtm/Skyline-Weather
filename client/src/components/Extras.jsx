import { useEffect, useState } from 'react';
import { api } from '../api.js';

export default function Extras({ location }) {
  const [x, setX] = useState(null);
  const [failed, setFailed] = useState(false);
  const [playing, setPlaying] = useState(null);

  useEffect(() => {
    let live = true;
    setX(null); setFailed(false); setPlaying(null);
    api.extras({ lat: location.lat, lon: location.lon, name: location.name, country: location.country })
      .then((r) => live && setX(r)).catch(() => live && setFailed(true));
    return () => { live = false; };
  }, [location.lat, location.lon]);

  if (failed) return <section className="card"><h2>Explore {location.name}</h2><p className="muted">Map and videos couldn't load right now. The weather above is unaffected.</p></section>;
  if (!x) return <section className="card"><h2>Explore {location.name}</h2><div className="skeleton" /></section>;

  return (
    <section className="card">
      <h2>Explore {location.name}</h2>
      <div className="explore">
        <div className="map">
          <iframe title={`Map of ${location.name}`} src={x.map.embedUrl} loading="lazy" referrerPolicy="no-referrer-when-downgrade" />
          <a href={x.map.googleUrl} target="_blank" rel="noreferrer">Open in Google Maps ↗</a>
        </div>
        {x.wikipedia && (
          <article className="wiki">
            {x.wikipedia.thumbnail && <img src={x.wikipedia.thumbnail} alt="" loading="lazy" />}
            <h3>{x.wikipedia.title}</h3>
            <p>{x.wikipedia.extract.length > 420 ? `${x.wikipedia.extract.slice(0, 420)}…` : x.wikipedia.extract}</p>
            {x.wikipedia.url && <a href={x.wikipedia.url} target="_blank" rel="noreferrer">Read more on Wikipedia ↗</a>}
          </article>
        )}
      </div>

      <h3 className="vh">Videos</h3>
      {x.youtube.videos.length > 0 ? (
        <div className="videos">
          {x.youtube.videos.map((v) => (
            <figure key={v.id}>
              {playing === v.id
                ? <iframe title={v.title} src={`https://www.youtube-nocookie.com/embed/${v.id}?autoplay=1`} allow="autoplay; encrypted-media; picture-in-picture" allowFullScreen />
                : <button onClick={() => setPlaying(v.id)} aria-label={`Play ${v.title}`}><img src={v.thumbnail} alt="" loading="lazy" /><span>▶</span></button>}
              <figcaption>{v.title}<small>{v.channel}</small></figcaption>
            </figure>
          ))}
        </div>
      ) : null}
    </section>
  );
}
