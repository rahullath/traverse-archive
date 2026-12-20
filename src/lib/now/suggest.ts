// One thing to do with free time, as a first physical step.
//
// Behavioural activation: action comes before motivation, so what's offered
// is small, concrete and startable. Choice overload: one at a time, with
// "something else" to move down the list. Basics (food, outside, one surface)
// are there because they help almost anyone get unstuck, and so someone with
// no intentions written down still gets something real.

import type { EnergyState, Intention, Suggestion, TimeOfDay } from './types';

const MIN = 60_000;
const MAX_SUGGESTIONS = 5;

interface Context {
  now: Date;
  /** Minutes of room: nothing longer is suggested. */
  room: number;
  state?: EnergyState;
  stuck?: boolean;
  daylightEnd?: Date;
  timeOfDay: TimeOfDay;
}

interface Scored extends Suggestion {
  score: number;
}

export function fmtMinutes(min: number): string {
  const m = Math.max(0, Math.round(min));
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  const r = m % 60;
  return r ? `${h} h ${r} min` : `${h} h`;
}

/** The first move for an intention that didn't declare one. */
export function defaultFirstStep(i: Pick<Intention, 'where'>): string {
  return i.where === 'out' ? 'Shoes on.' : 'Get out what it needs and put it in front of you.';
}

function hourOf(d: Date): number {
  return d.getHours() + d.getMinutes() / 60;
}

function isMealTime(now: Date): boolean {
  const h = hourOf(now);
  return (h >= 11.5 && h < 14) || (h >= 17.5 && h < 20.5);
}

function lowEnough(state: EnergyState | undefined, stuck: boolean | undefined): boolean {
  return !!stuck || state === 'foggy' || state === 'low' || state === 'overwhelmed' || state === 'avoiding';
}

function basics(ctx: Context): Scored[] {
  const out: Scored[] = [];
  const low = lowEnough(ctx.state, ctx.stuck);

  const meal = isMealTime(ctx.now);
  out.push({
    id: 'basic:eat',
    title: 'Eat something',
    firstStep: 'Go to the kitchen and get one thing out.',
    minutes: 15,
    reason: meal ? (hourOf(ctx.now) < 15 ? 'around lunchtime' : 'around dinnertime') : '',
    score: meal ? 3 : 0.5,
  });

  const lightLeft = ctx.daylightEnd ? (ctx.daylightEnd.getTime() - ctx.now.getTime()) / MIN : null;
  const canGoOut = lightLeft === null ? hourOf(ctx.now) < 20 : lightLeft >= 15;
  if (canGoOut) {
    const fading = lightLeft !== null && lightLeft <= 180;
    out.push({
      id: 'basic:outside',
      title: 'Step outside',
      firstStep: 'Shoes on. Just to the end of the street.',
      minutes: 10,
      reason: lightLeft !== null ? `about ${fmtMinutes(Math.floor(lightLeft / 5) * 5)} of light left` : '',
      score: 1 + (fading ? 1.5 : 0) + (low ? 1 : 0),
    });
  }

  out.push({
    id: 'basic:surface',
    title: 'Reset one surface',
    firstStep: 'Pick one surface. Put five things where they go.',
    minutes: 10,
    reason: 'small, and it shows',
    score: 0.5 + (low ? 0.5 : 0),
  });

  return out;
}

function fromIntentions(intentions: Intention[], ctx: Context): Scored[] {
  const low = lowEnough(ctx.state, ctx.stuck);
  return intentions
    .filter(i => i.doneThisWeek < i.timesPerWeek)
    .filter(i => !(ctx.state === 'overwhelmed' && (i.energy !== 'low' || i.minutes > 30)))
    .map(i => {
      let score = 2 + (i.timesPerWeek - i.doneThisWeek) / Math.max(1, i.timesPerWeek);
      if (i.timeOfDay?.length) score += i.timeOfDay.includes(ctx.timeOfDay) ? 1 : -1;
      if (low && i.energy !== 'low') score -= i.energy === 'high' ? 3 : 1.5;
      if (ctx.stuck && i.minutes > 30) score -= 1;
      if (i.where === 'out' && ctx.daylightEnd && ctx.daylightEnd.getTime() - ctx.now.getTime() < 15 * MIN) score -= 2;
      const left = i.timesPerWeek - i.doneThisWeek;
      return {
        id: `intention:${i.id}`,
        intentionId: i.id,
        title: i.title,
        firstStep: i.firstStep?.trim() || defaultFirstStep(i),
        minutes: i.minutes,
        reason: i.timesPerWeek > 1 && left > 0 ? `${left} of ${i.timesPerWeek} left this week` : '',
        score,
      };
    });
}

/** Best first. Nothing that doesn't fit the room. */
export function suggest(intentions: Intention[], ctx: Context): Suggestion[] {
  return [...fromIntentions(intentions, ctx), ...basics(ctx)]
    .filter(s => s.minutes <= ctx.room)
    .sort((a, b) => b.score - a.score || a.minutes - b.minutes)
    .slice(0, MAX_SUGGESTIONS)
    .map(({ score: _, ...s }) => s);
}

/**
 * Getting out of bed or off the phone comes before any task: change the body
 * and the room first. Shown one at a time when the user says they're stuck.
 */
export const UNSTICK_STEPS = [
  'Sit up. Both feet on the floor.',
  'Stand up and get a glass of water.',
  'Go to another room, or open a window or the door.',
] as const;
