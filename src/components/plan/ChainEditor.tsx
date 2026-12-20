// Plan → your chain. One list the user owns: name, minutes, how much it
// matters when time is short, and whether it has to come after the step
// above. Unlinked steps can be flipped around on the day.

import React, { useEffect, useState } from 'react';
import { Seg } from '@/components/tv';
import type { RoutineStep, RoutineTier } from '@/lib/chains/routine';
import { ROUTINE_LIMITS, routineMinutes } from '@/lib/chains/routine';

const TIER_OPTIONS = [
  { value: 'keystone', label: 'keystone' },
  { value: 'essential', label: 'needed' },
  { value: 'optional', label: 'if time' },
];

type Status = 'loading' | 'ready' | 'saving' | 'saved' | 'error';

let newId = 0;
const makeId = () => `step-${Date.now().toString(36)}-${(newId++).toString(36)}`;

export function ChainEditor({ startOpen = false }: { startOpen?: boolean }) {
  const [steps, setSteps] = useState<RoutineStep[]>([]);
  const [isDefault, setIsDefault] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [status, setStatus] = useState<Status>('loading');
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/chain-routine')
      .then(r => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then(d => {
        setSteps(Array.isArray(d.routine) ? d.routine : []);
        setIsDefault(!!d.is_default);
        setStatus('ready');
      })
      .catch(() => { setStatus('error'); setMessage("Couldn't load your chain. The defaults still work."); });
  }, []);

  const change = (next: RoutineStep[]) => {
    // The first step has nothing above it to follow.
    setSteps(next.map((s, i) => (i === 0 && s.linked ? { ...s, linked: false } : s)));
    setDirty(true);
    if (status === 'saved') setStatus('ready');
  };

  const update = (i: number, patch: Partial<RoutineStep>) =>
    change(steps.map((s, j) => (j === i ? { ...s, ...patch } : s)));

  const setTier = (i: number, tier: RoutineTier) =>
    // One keystone: picking a new one makes the old one "needed".
    change(steps.map((s, j) => (j === i ? { ...s, tier } : tier === 'keystone' && s.tier === 'keystone' ? { ...s, tier: 'essential' } : s)));

  const move = (i: number, by: -1 | 1) => {
    const j = i + by;
    if (j < 0 || j >= steps.length) return;
    const next = [...steps];
    [next[i], next[j]] = [next[j], next[i]];
    change(next);
  };

  const remove = (i: number) => change(steps.filter((_, j) => j !== i));
  const add = () => change([...steps, { id: makeId(), name: '', minutes: 5, tier: 'essential' }]);

  const invalid = steps.some(s => !s.name.trim() || s.name.length > ROUTINE_LIMITS.maxName);

  const save = async () => {
    if (invalid || steps.length === 0) {
      setMessage('Every step needs a name.');
      return;
    }
    setStatus('saving');
    setMessage(null);
    try {
      const r = await fetch('/api/chain-routine', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ routine: steps.map(s => ({ ...s, name: s.name.trim() })) }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.message || "Couldn't save.");
      setSteps(d.routine);
      setIsDefault(false);
      setDirty(false);
      setStatus('saved');
    } catch (e) {
      setStatus('error');
      setMessage(e instanceof Error ? e.message : "Couldn't save.");
    }
  };

  const total = routineMinutes(steps);
  const keystone = steps.find(s => s.tier === 'keystone');

  return (
    <details className="tv-now-day tv-chain" open={startOpen || undefined}>
      <summary className="tv-label">
        your chain · {steps.length} steps · ~{total} min{keystone ? ` · keystone: ${keystone.name.toLowerCase()}` : ''}
      </summary>
      <p className="tv-prompt__caption" style={{ margin: '8px 0 12px' }}>
        The usual order. Steps linked <span className="tv-mono">↳</span> always come after the one above; everything
        else can be flipped on the day. When time is short, only “if time” steps are ever suggested for skipping.
        {isDefault ? ' This is a starting point — make it yours.' : ''}
      </p>

      {status === 'loading' && <p className="tv-ui-s">loading…</p>}

      {status !== 'loading' && (
        <ol className="tv-chain__list">
          {steps.map((s, i) => (
            <li key={s.id} className="tv-chain__row">
              <div className="tv-chain__line">
                <div className="tv-chain__move">
                  <button className="tv-close" aria-label={`move ${s.name || 'step'} up`} disabled={i === 0} onClick={() => move(i, -1)}>↑</button>
                  <button className="tv-close" aria-label={`move ${s.name || 'step'} down`} disabled={i === steps.length - 1} onClick={() => move(i, 1)}>↓</button>
                </div>
                <input
                  className="tv-field__input tv-chain__name"
                  aria-label="step name"
                  value={s.name}
                  maxLength={ROUTINE_LIMITS.maxName}
                  placeholder="e.g. feed the cat"
                  onChange={e => update(i, { name: e.target.value })}
                />
                <input
                  className="tv-field__input tv-chain__min"
                  aria-label={`minutes for ${s.name || 'step'}`}
                  type="number"
                  min={0}
                  max={ROUTINE_LIMITS.maxMinutes}
                  value={s.minutes}
                  onChange={e => update(i, { minutes: Math.max(0, Math.min(ROUTINE_LIMITS.maxMinutes, Number(e.target.value) || 0)) })}
                />
                <span className="tv-ui-s">m</span>
                <button className="tv-close" aria-label={`remove ${s.name || 'step'}`} onClick={() => remove(i)}>×</button>
              </div>
              <div className="tv-chain__line tv-chain__line--meta">
                <Seg value={s.tier} options={TIER_OPTIONS} onChange={v => setTier(i, v as RoutineTier)} />
                {i > 0 && (
                  <button
                    className={`tv-close tv-chain__link${s.linked ? ' tv-chain__link--on' : ''}`}
                    aria-pressed={!!s.linked}
                    onClick={() => update(i, { linked: !s.linked })}
                  >
                    ↳ {s.linked ? `after ${steps[i - 1].name.toLowerCase() || 'above'}` : 'any order'}
                  </button>
                )}
              </div>
            </li>
          ))}
        </ol>
      )}

      {status !== 'loading' && (
        <div className="tv-actions">
          {steps.length < ROUTINE_LIMITS.maxSteps && (
            <button className="tv-btn tv-btn--ghost" onClick={add}>
              <span>Add a step</span><span className="tv-btn__hint">+</span>
            </button>
          )}
          <button className="tv-btn tv-btn--primary" onClick={save} disabled={!dirty || status === 'saving'}>
            <span>{status === 'saving' ? 'Saving…' : status === 'saved' && !dirty ? 'Saved' : 'Save my chain'}</span>
            <span className="tv-btn__hint">used from the next plan</span>
          </button>
          {message && <p className="tv-field-error" role="alert" style={{ margin: 0 }}>{message}</p>}
        </div>
      )}
    </details>
  );
}
