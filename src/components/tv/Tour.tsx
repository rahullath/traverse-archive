import React, { useEffect, useState } from 'react';
import type { RouteKey } from './nav';

// A short walk round the tabs, shown once. It sits above the nav and never
// blocks the page: "Skip the tour" ends it in one tap, and Settings can show
// it again. Kept on the device only.

export const TOUR_KEY = 'traverse.tour';

const STEPS: { key: RouteKey; title: string; text: string }[] = [
  { key: 'today', title: 'Today', text: 'What to do now: the next step, the one time that matters, and free time left free. If you can’t get going, there’s a button for that.' },
  { key: 'plan', title: 'Plan', text: 'Add what’s fixed for today or tomorrow. Your chain lives here too: the few steps between bed and the door.' },
  { key: 'clinical', title: 'Clinical', text: 'Why traverse works the way it does, and NHS support for when you need more than an app.' },
  { key: 'settings', title: 'Settings', text: 'Your rhythm, your meds, how it looks, and this tour again.' },
];

export function tourDone(): boolean {
  try { return localStorage.getItem(TOUR_KEY) === 'done'; } catch { return true; }
}
export function resetTour() {
  try { localStorage.removeItem(TOUR_KEY); } catch { /* blocked: fine */ }
}

export function Tour() {
  const [step, setStep] = useState<number | null>(null);

  // Decide after mount: the server never knows, so nothing flashes.
  useEffect(() => {
    const asked = new URLSearchParams(window.location.search).has('tour');
    if (asked || !tourDone()) setStep(0);
  }, []);

  // Point at the tab being explained.
  useEffect(() => {
    const els = step == null ? [] : Array.from(document.querySelectorAll<HTMLElement>(`[data-tour="${STEPS[step].key}"]`));
    els.forEach(el => el.classList.add('tv-tour-spot'));
    return () => els.forEach(el => el.classList.remove('tv-tour-spot'));
  }, [step]);

  if (step == null) return null;
  const s = STEPS[step];
  const last = step === STEPS.length - 1;
  const end = () => {
    try { localStorage.setItem(TOUR_KEY, 'done'); } catch { /* blocked: fine */ }
    setStep(null);
  };

  return (
    <aside className="tv-tour" role="dialog" aria-modal="false" aria-label="a quick tour">
      <div className="tv-label">tour · {step + 1} of {STEPS.length}</div>
      <p className="tv-tour__title">{s.title}</p>
      <p className="tv-ui" style={{ margin: 0 }}>{s.text}</p>
      <div className="tv-tour__actions">
        <button className="tv-close" onClick={end}>Skip the tour</button>
        <button className="tv-btn tv-btn--primary tv-tour__next" onClick={() => (last ? end() : setStep(step + 1))}>
          <span>{last ? 'Got it' : 'Next'}</span>
        </button>
      </div>
    </aside>
  );
}
