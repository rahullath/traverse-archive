// Today, driven by the now engine: one card for what's next, a chooser for
// what to skip, offers when there's room, and the week's intentions.
// Built on the tv/ primitives and classes — no new visual language.

import React, { useMemo, useState } from 'react';
import type { EnergyState, Intention, NowResult, StepView, StoredIntention } from '@/lib/now';
import { fmtDuration } from '@/lib/now';
import { formatTime, type TimeFormat } from '@/lib/copy/time';
import { Seg } from '@/components/tv';

// ─── Energy tap ───────────────────────────────────────────────────────────────

const ENERGY: { value: EnergyState; label: string }[] = [
  { value: 'foggy', label: 'foggy' },
  { value: 'overwhelmed', label: 'a lot' },
  { value: 'avoiding', label: 'avoiding' },
  { value: 'low', label: 'low' },
  { value: 'ready', label: 'ready' },
];

export function EnergyTap({ value, onChange }: { value?: EnergyState; onChange: (v?: EnergyState) => void }) {
  return (
    <div className="tv-now-energy" aria-label="energy, optional">
      <span className="tv-label">energy · optional · forgotten tomorrow</span>
      <Seg
        value={value ?? ''}
        options={ENERGY}
        onChange={v => onChange(v === value ? undefined : (v as EnergyState))}
      />
    </div>
  );
}

// ─── Step rows ────────────────────────────────────────────────────────────────

function StepRow({ step, onDone, onSkip }: { step: StepView; onDone: () => void; onSkip: () => void }) {
  return (
    <article className={['tv-block', step.tier === 'keystone' ? 'tv-block--keystone' : ''].filter(Boolean).join(' ')}>
      <div className="tv-block__time">{step.minutes}m</div>
      <div className="tv-block__gutter" />
      <div className="tv-block__body">
        <div className="tv-block__name">{step.name}</div>
        <div className="tv-block__meta">
          {step.tier === 'keystone' ? 'keystone' : step.tier === 'optional' ? 'if there’s time' : 'chain'}
        </div>
      </div>
      <div className="tv-now-rowactions">
        <button className="tv-close" onClick={onDone}>done</button>
        <button className="tv-close" onClick={onSkip}>skip</button>
      </div>
    </article>
  );
}

// ─── The card ─────────────────────────────────────────────────────────────────

export function NowCard({
  result,
  timeFormat,
  onDone,
  onSkip,
  onOpenChooser,
}: {
  result: NowResult;
  timeFormat: TimeFormat;
  onDone: (id: string) => void;
  onSkip: (id: string) => void;
  onOpenChooser: () => void;
}) {
  const t = (d: Date) => formatTime(d, timeFormat);
  const { anchor, slackMinutes: slack, shortfall } = result;
  const keystone = result.prep.find(s => s.tier === 'keystone');

  let label = '';
  let display: React.ReactNode = null;
  let prose: React.ReactNode = null;

  if (result.phase === 'at-anchor' && anchor) {
    label = 'now';
    display = <>At {anchor.title}.</>;
    prose = <>Until {t(anchor.end)}. Nothing else to hold right now.</>;
  } else if (result.phase === 'toward-anchor' && anchor && slack !== null) {
    const travel = anchor.travelMinutes > 0;
    label = `${anchor.soft ? 'chosen' : 'next'} · ${anchor.title} · ${t(anchor.start)}`;
    if (shortfall) {
      display = travel ? <>Leave by {t(anchor.leaveBy)}.</> : <>{anchor.title} at {t(anchor.start)}.</>;
      prose = (
        <>
          The chain needs <strong>{shortfall.minutesShort} min</strong> more than there is. Time physics, not you.{' '}
          <button className="tv-inline-link" onClick={onOpenChooser}>Choose what to skip →</button>
        </>
      );
    } else if (slack > 20) {
      display = <><em>Free</em> for {fmtDuration(slack)}.</>;
      prose = (
        <>
          Start the chain by <strong>{t(anchor.startBy)}</strong>
          {travel ? <> to leave by <strong>{t(anchor.leaveBy)}</strong></> : null}. Or start now — it doesn’t have to wait.
        </>
      );
    } else if (slack >= 0) {
      display = travel ? <>Leave by {t(anchor.leaveBy)}.</> : <>Start by {t(anchor.startBy)}.</>;
      prose = <>Start the chain by <strong>{t(anchor.startBy)}</strong> — {slack === 0 ? 'that’s now' : `${slack} min from now`}.</>;
    } else {
      display = travel ? <>Leave by {t(anchor.leaveBy)}.</> : <>{anchor.title} at {t(anchor.start)}.</>;
      prose = <>A few minutes behind, still fine until <strong>{t(anchor.latestLeave)}</strong>.</>;
    }
  } else {
    label = 'open day';
    display = keystone ? <>Nothing fixed today. <em>{keystone.name} first?</em></> : <>Nothing fixed today.</>;
    prose = <>Nothing has to happen. If you’d like the day to have a shape, pick one thing below.</>;
  }

  return (
    <section className="tv-now" aria-label="what now">
      <div className="tv-label">{label}</div>
      <h1 className="tv-display">{display}</h1>
      <p className="tv-prose" style={{ margin: 0 }}>{prose}</p>
      {result.next.length > 0 && (
        <div className="tv-now-steps">
          <div className="tv-label" style={{ paddingBottom: 4 }}>next</div>
          {result.next.map(s => (
            <StepRow key={s.id} step={s} onDone={() => onDone(s.id)} onSkip={() => onSkip(s.id)} />
          ))}
          {result.prep.length > result.next.length && (
            <p className="tv-ui-s" style={{ margin: '6px 0 0' }}>
              then {result.prep.length - result.next.length} more · order is a suggestion, flip what you like
            </p>
          )}
        </div>
      )}
      {result.later.length > 0 && (
        <div className="tv-now-later">
          <div className="tv-label">later</div>
          {result.later.map(a => (
            <p key={a.id} className="tv-ui" style={{ margin: 0 }}>
              {a.title} · {t(a.start)}
              <span className="tv-ui-s"> · {a.travelMinutes > 0 ? `leave ${t(a.leaveBy)}` : 'no travel'}</span>
            </p>
          ))}
        </div>
      )}
    </section>
  );
}

// ─── Choose what to skip ──────────────────────────────────────────────────────

export function SkipChooser({
  result,
  timeFormat,
  onSkip,
  onNotGoing,
  onRebuild,
  onClose,
}: {
  result: NowResult;
  timeFormat: TimeFormat;
  onSkip: (ids: string[]) => void;
  onNotGoing: () => void;
  onRebuild: () => void;
  onClose: () => void;
}) {
  const shortfall = result.shortfall;
  const [picked, setPicked] = useState<Set<string>>(() => new Set(shortfall?.suggestedDrops.map(s => s.id) ?? []));
  const optional = result.prep.filter(s => s.tier === 'optional');
  const necessary = result.prep.filter(s => s.tier !== 'optional');
  const skipping = result.prep.filter(s => picked.has(s.id)).reduce((t, s) => t + s.minutes, 0);
  const short = shortfall?.minutesShort ?? 0;
  const stillShort = Math.max(0, short - skipping);

  const toggle = (id: string) =>
    setPicked(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const Row = ({ s }: { s: StepView }) => (
    <button
      className={`tv-btn tv-btn--quiet tv-now-pick${picked.has(s.id) ? ' tv-now-pick--on' : ''}`}
      aria-pressed={picked.has(s.id)}
      onClick={() => toggle(s.id)}
    >
      <span>
        <span className="tv-now-pick__box" aria-hidden="true">{picked.has(s.id) ? '×' : ''}</span>
        {s.name}
      </span>
      <span className="tv-btn__hint">{s.minutes}m{s.tier === 'keystone' ? ' · keystone' : ''}</span>
    </button>
  );

  return (
    <div className="tv-prompt" role="dialog" aria-label="choose what to skip">
      <div className="tv-prompt__header">
        <div className="tv-label">
          {shortfall && result.anchor ? `${short} min short · leave by ${formatTime(result.anchor.latestLeave, timeFormat)}` : 'what can go'}
        </div>
        <button className="tv-close" onClick={onClose}>back</button>
      </div>
      <h2 className="tv-prompt__title">What’s okay to skip today?</h2>
      <p className="tv-prompt__caption">Nothing goes unless you tick it. Suggestions are only suggestions.</p>

      {optional.length > 0 && (
        <section className="tv-actions">
          <div className="tv-label">if there’s time</div>
          {optional.map(s => <Row key={s.id} s={s} />)}
        </section>
      )}
      {necessary.length > 0 && (
        <section className="tv-actions">
          <div className="tv-label">usually needed · only if you’re sure</div>
          {necessary.map(s => <Row key={s.id} s={s} />)}
        </section>
      )}

      <p className="tv-ui-s" style={{ margin: 0 }}>
        skipping {skipping} min
        {shortfall ? (stillShort > 0 ? ` · still ${stillShort} min short` : ' · that’s enough') : ''}
      </p>

      <div className="tv-actions">
        <button
          className="tv-btn tv-btn--primary"
          disabled={picked.size === 0}
          onClick={() => onSkip(result.prep.filter(s => picked.has(s.id)).map(s => s.id))}
        >
          <span>Skip {picked.size === 1 ? 'this' : 'these'}</span>
          <span className="tv-btn__hint">{picked.size}</span>
        </button>
        {shortfall && (
          <>
            <button className="tv-btn tv-btn--quiet" onClick={onClose}>
              <span>Go anyway, a bit late</span><span className="tv-btn__hint">fine</span>
            </button>
            <button className="tv-btn tv-btn--quiet" onClick={onNotGoing}>
              <span>Not going today</span><span className="tv-btn__hint">skip anchor</span>
            </button>
          </>
        )}
        <button className="tv-btn tv-btn--ghost" onClick={onRebuild}>
          <span>Rebuild from now</span><span className="tv-btn__hint">→</span>
        </button>
      </div>
    </div>
  );
}

// ─── Offers ───────────────────────────────────────────────────────────────────

export function Offers({
  result,
  chosen,
  onChoose,
  onDoneChosen,
  onClearChosen,
}: {
  result: NowResult;
  chosen: Intention | null;
  onChoose: (i: Intention, startInMinutes: number) => void;
  onDoneChosen: () => void;
  onClearChosen: () => void;
}) {
  const [asking, setAsking] = useState<Intention | null>(null);

  if (chosen) {
    return (
      <section className="tv-card tv-card--quote" aria-label="chosen for today">
        <div className="tv-label">today · your pick</div>
        <p className="tv-prose" style={{ margin: 0 }}><strong>{chosen.title}</strong> · {fmtDuration(chosen.minutes)}</p>
        <div className="tv-now-inline">
          <button className="tv-close" onClick={onDoneChosen}>did it</button>
          <button className="tv-close" onClick={onClearChosen}>not today</button>
        </div>
      </section>
    );
  }

  if (result.offers.length === 0) return null;

  if (asking) {
    return (
      <section className="tv-card" aria-label="when">
        <div className="tv-label">{asking.title} · when?</div>
        <div className="tv-actions">
          {[
            { m: 0, label: 'Now' },
            { m: 30, label: 'In 30 min' },
            { m: 60, label: 'In an hour' },
          ].map(o => (
            <button key={o.m} className="tv-btn tv-btn--quiet" onClick={() => { onChoose(asking, o.m); setAsking(null); }}>
              <span>{o.label}</span><span className="tv-btn__hint">→</span>
            </button>
          ))}
        </div>
        <button className="tv-close" onClick={() => setAsking(null)}>back</button>
      </section>
    );
  }

  return (
    <section className="tv-now-offers" aria-label="room for something">
      <div className="tv-label">room for something? · {fmtDuration(result.roomMinutes)} free</div>
      <div className="tv-actions">
        {result.offers.map(o => (
          <button key={o.intention.id} className="tv-btn tv-btn--quiet tv-now-offer" onClick={() => setAsking(o.intention)}>
            <span className="tv-now-offer__title">{o.intention.title}</span>
            <span className="tv-btn__hint">
              {fmtDuration(o.intention.minutes)}{o.reason ? ` · ${o.reason}` : ''}
            </span>
          </button>
        ))}
      </div>
      <p className="tv-ui-s" style={{ margin: 0 }}>or nothing. free time is allowed to stay free.</p>
    </section>
  );
}

// ─── This week's intentions ───────────────────────────────────────────────────

const SIZES = [
  { value: '15', label: '15m' },
  { value: '30', label: '30m' },
  { value: '60', label: '1h' },
  { value: '120', label: '2h+' },
];
const EFFORT = [
  { value: 'low', label: 'easy' },
  { value: 'medium', label: 'some' },
  { value: 'high', label: 'a lot' },
];
const WHERE = [
  { value: 'home', label: 'home' },
  { value: 'out', label: 'out' },
];
const WHEN = [
  { value: 'any', label: 'any' },
  { value: 'morning', label: 'morn' },
  { value: 'afternoon', label: 'aft' },
  { value: 'evening', label: 'eve' },
];
const TIMES = [
  { value: '1', label: '1×' },
  { value: '2', label: '2×' },
  { value: '3', label: '3×' },
  { value: '5', label: '5×' },
];

export function IntentionsEditor({
  intentions,
  onSave,
  onRemove,
  startOpen = false,
}: {
  intentions: Intention[];
  onSave: (i: StoredIntention) => void;
  onRemove: (id: string) => void;
  startOpen?: boolean;
}) {
  const [adding, setAdding] = useState(false);
  const [title, setTitle] = useState('');
  const [minutes, setMinutes] = useState('30');
  const [energy, setEnergy] = useState('low');
  const [where, setWhere] = useState('home');
  const [when, setWhen] = useState('any');
  const [times, setTimes] = useState('2');

  const summary = useMemo(
    () => (intentions.length === 0 ? 'nothing yet' : `${intentions.length} thing${intentions.length === 1 ? '' : 's'}`),
    [intentions.length],
  );

  const save = () => {
    const name = title.trim();
    if (!name) return;
    onSave({
      id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      title: name,
      minutes: Number(minutes),
      energy: energy as Intention['energy'],
      where: where as Intention['where'],
      timeOfDay: when === 'any' ? undefined : [when as 'morning' | 'afternoon' | 'evening'],
      timesPerWeek: Number(times),
    });
    setTitle('');
    setAdding(false);
  };

  return (
    <details className="tv-now-week" open={startOpen || undefined}>
      <summary className="tv-label">this week · what would you like your time to hold? · {summary}</summary>
      <p className="tv-prompt__caption" style={{ margin: '8px 0' }}>
        A project, a book, an instrument, a film, the park, the laundry. traverse offers one when there’s room. Stays on this device.
      </p>
      {intentions.map(i => (
        <div key={i.id} className="tv-setting">
          <div className="tv-setting__label">
            <span className="tv-setting__name">{i.title}</span>
            <span className="tv-setting__hint">
              {fmtDuration(i.minutes)} · {i.where} · {i.doneThisWeek}/{i.timesPerWeek} this week
            </span>
          </div>
          <button className="tv-close" onClick={() => onRemove(i.id)}>remove</button>
        </div>
      ))}
      {adding ? (
        <div className="tv-form tv-now-form">
          <label className="tv-field">
            <span className="tv-field__label">what</span>
            <input
              className="tv-field__input"
              value={title}
              placeholder="e.g. guitar, laundry, the park"
              onChange={e => setTitle(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter') save(); }}
              autoFocus
            />
          </label>
          <div className="tv-now-segrow"><span className="tv-label">about</span><Seg value={minutes} options={SIZES} onChange={setMinutes} /></div>
          <div className="tv-now-segrow"><span className="tv-label">effort</span><Seg value={energy} options={EFFORT} onChange={setEnergy} /></div>
          <div className="tv-now-segrow"><span className="tv-label">where</span><Seg value={where} options={WHERE} onChange={setWhere} /></div>
          <div className="tv-now-segrow"><span className="tv-label">best</span><Seg value={when} options={WHEN} onChange={setWhen} /></div>
          <div className="tv-now-segrow"><span className="tv-label">per week</span><Seg value={times} options={TIMES} onChange={setTimes} /></div>
          <div className="tv-now-inline">
            <button className="tv-btn tv-btn--primary tv-inline-btn" onClick={save} disabled={!title.trim()}>
              <span>Add</span>
            </button>
            <button className="tv-close" onClick={() => setAdding(false)}>cancel</button>
          </div>
        </div>
      ) : (
        <button className="tv-btn tv-btn--ghost" onClick={() => setAdding(true)}>
          <span>Add something</span><span className="tv-btn__hint">+</span>
        </button>
      )}
    </details>
  );
}
