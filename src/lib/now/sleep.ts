// Tonight: when to sleep, said so it never reads as failing.
//
// The suggestion is always forward-looking. Before the suggested time it
// says what that time gives you; after it, it says what's still possible
// from now ("asleep in the next half hour still gives you 7 hours"). It
// never says late, missed or should. Nothing is recorded.

const MIN = 60_000;
/** Lead-in before the suggested time. */
export const WIND_DOWN_MINUTES = 45;
/** Roughly how long it takes to actually fall asleep. */
const SETTLE_MINUTES = 20;

export type TonightPhase =
  /** Well before: here's the time that gives you enough. */
  | 'later'
  /** Inside the wind-down window. */
  | 'wind-down'
  /** Past the suggested time, still plenty possible. */
  | 'still-enough'
  /** Shorter night, still worth it. */
  | 'short'
  /** Very short: any sleep helps. */
  | 'very-short';

export interface Tonight {
  phase: TonightPhase;
  wakeBy: Date;
  bedtime: Date;
  windDownAt: Date;
  /** Hours of sleep if asleep about 20 minutes from now, to the half hour. */
  hoursIfNow: number;
  /** The hours the bedtime was worked out from. */
  hours: number;
}

/** Hours the user's own sleep and wake times add up to; 8 if unknown. */
export function sleepHours(sleepHHMM?: string, wakeHHMM?: string): number {
  const m = (s?: string) => {
    const r = s && /^(\d{1,2}):(\d{2})$/.exec(s);
    return r ? Number(r[1]) * 60 + Number(r[2]) : null;
  };
  const sleep = m(sleepHHMM);
  const wake = m(wakeHHMM);
  if (sleep === null || wake === null) return 8;
  const span = ((wake - sleep + 24 * 60) % (24 * 60)) / 60;
  return Math.min(10, Math.max(6.5, span || 8));
}

const halfHours = (min: number) => Math.max(0, Math.floor(min / 30) / 2);

export function tonight(now: Date, wakeBy: Date, hours = 8): Tonight | null {
  if (wakeBy <= now) return null;
  const bedtime = new Date(wakeBy.getTime() - hours * 60 * MIN);
  const windDownAt = new Date(bedtime.getTime() - WIND_DOWN_MINUTES * MIN);
  const hoursIfNow = halfHours((wakeBy.getTime() - now.getTime()) / MIN - SETTLE_MINUTES);
  const phase: TonightPhase =
    now < windDownAt ? 'later'
    : now < bedtime ? 'wind-down'
    : hoursIfNow >= 6 ? 'still-enough'
    : hoursIfNow >= 3.5 ? 'short'
    : 'very-short';
  return { phase, wakeBy, bedtime, windDownAt, hoursIfNow, hours };
}

export const fmtHours = (h: number) => (Number.isInteger(h) ? `${h} hours` : `${Math.floor(h)}½ hours`);
