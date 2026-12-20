// Crisis signposting and NHS Talking Therapies. Plain links: nothing is
// recorded about who opens this or when.

import React from 'react';
import { URGENT_HELP, EMERGENCY, TALKING_THERAPIES } from '@/lib/support/help';

function Lines() {
  return (
    <>
      {URGENT_HELP.map(l => (
        <div key={l.name} className="tv-setting">
          <div className="tv-setting__label">
            <span className="tv-setting__name">{l.name}</span>
            <span className="tv-setting__hint">{l.what}</span>
          </div>
          <a className="tv-btn tv-btn--quiet tv-inline-btn" href={l.href}>{l.action}</a>
        </div>
      ))}
      <p className="tv-ui-s" style={{ margin: '8px 0 0' }}>
        <a href={EMERGENCY.href} style={{ color: 'var(--accent)' }}>{EMERGENCY.text}</a>
      </p>
    </>
  );
}

function Therapies() {
  return (
    <p className="tv-prose" style={{ margin: 0 }}>
      <strong>{TALKING_THERAPIES.name}.</strong> {TALKING_THERAPIES.what}{' '}
      <a href={TALKING_THERAPIES.href} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--accent)' }}>
        {TALKING_THERAPIES.action}
      </a>
      .
    </p>
  );
}

/** Settings: always visible, calm. */
export function HelpCard() {
  return (
    <section className="tv-card" aria-label="if it's more than a hard day" style={{ marginTop: 16 }}>
      <div className="tv-label">if it’s more than a hard day</div>
      <p className="tv-prose" style={{ margin: 0 }}>
        traverse helps with getting started. It isn’t a crisis service. These are:
      </p>
      <Lines />
      <div style={{ borderTop: '1px solid var(--rule)', marginTop: 12, paddingTop: 12 }}>
        <Therapies />
      </div>
    </section>
  );
}

/** Inside "can't get going": one quiet line, opens on tap. */
export function HelpQuiet() {
  return (
    <details className="tv-now-help">
      <summary className="tv-ui-s" style={{ cursor: 'pointer' }}>If this is more than stuck</summary>
      <div style={{ paddingTop: 8 }}>
        <Lines />
        <div style={{ marginTop: 12 }}>
          <Therapies />
        </div>
      </div>
    </details>
  );
}
