
import { AUTHOR, PM_ACCELERATOR } from '../config.js';

export default function About() {
  return (
    <footer className="about card">
      <div>
        <h2>Built by {AUTHOR.name}</h2>
        <p className="muted">
          {AUTHOR.role}. Skyline is a full-stack weather application
          built using React, Express and SQLite, with external API integrations.
        </p>
        <p className="row wrap links">
          <a href={AUTHOR.github} target="_blank" rel="noreferrer">
            GitHub ↗
          </a>
          <a href={AUTHOR.linkedin} target="_blank" rel="noreferrer">
            LinkedIn ↗
          </a>
        </p>
      </div>

      <div>
        <h2>About {PM_ACCELERATOR.name}</h2>
        <p>{PM_ACCELERATOR.description}</p>
        <p className="row wrap links">
          <a href={PM_ACCELERATOR.linkedin} target="_blank" rel="noreferrer">
            {PM_ACCELERATOR.name} on LinkedIn ↗
          </a>
        </p>
      </div>

      <p className="credits muted">
        Weather &amp; air quality by Open-Meteo · Places by Open-Meteo
        &amp; OpenStreetMap · Summaries by Wikipedia.
      </p>
    </footer>
  );
}
