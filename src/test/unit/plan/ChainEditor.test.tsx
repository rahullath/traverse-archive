import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { ChainEditor } from '@/components/plan/ChainEditor';

const routine = [
  { id: 'cat', name: 'Feed cat', minutes: 5, tier: 'essential' },
  { id: 'shower', name: 'Shower', minutes: 15, tier: 'keystone' },
  { id: 'skin', name: 'Skincare', minutes: 10, tier: 'optional' },
];

describe('ChainEditor', () => {
  let puts: any[];
  beforeEach(() => {
    puts = [];
    vi.stubGlobal('fetch', vi.fn((url: string, init?: RequestInit) => {
      if (init?.method === 'PUT') {
        const body = JSON.parse(String(init.body));
        puts.push(body);
        return Promise.resolve(new Response(JSON.stringify({ routine: body.routine, is_default: false }), { status: 200 }));
      }
      return Promise.resolve(new Response(JSON.stringify({ routine, is_default: true }), { status: 200 }));
    }));
  });
  afterEach(() => vi.unstubAllGlobals());

  it('edits tier, link and order, and saves the chain by itself', async () => {
    render(<ChainEditor startOpen saveDelay={0} />);
    await screen.findByDisplayValue('Skincare');

    // Link skincare to the step above (shower).
    const links = screen.getAllByRole('button', { name: /any order/ });
    fireEvent.click(links[1]);
    expect(screen.getByRole('button', { name: /after shower/ })).toBeTruthy();

    // Make feed cat the keystone: shower drops to "needed".
    fireEvent.click(screen.getAllByRole('button', { name: 'keystone' })[0]);

    // Move skincare up one: now above shower, link follows the row.
    fireEvent.click(screen.getByRole('button', { name: 'move Skincare up' }));

    await waitFor(() => expect(puts.length).toBeGreaterThan(0));
    await screen.findByText(/^saved/);
    const saved = puts[puts.length - 1].routine;
    expect(saved.map((s: any) => s.name)).toEqual(['Feed cat', 'Skincare', 'Shower']);
    expect(saved.map((s: any) => s.tier)).toEqual(['keystone', 'optional', 'essential']);
    expect(saved[1].linked).toBe(true);
  });

  it('an unnamed step waits; the rest still saves', async () => {
    render(<ChainEditor startOpen saveDelay={0} />);
    await screen.findByDisplayValue('Feed cat');
    fireEvent.click(screen.getByText('Add a step'));
    expect(await screen.findByText(/unnamed steps wait/)).toBeTruthy();
    await waitFor(() => expect(puts).toHaveLength(1));
    expect(puts[0].routine.map((s: any) => s.name)).toEqual(['Feed cat', 'Shower', 'Skincare']);
    fireEvent.change(screen.getAllByLabelText('step name')[3], { target: { value: 'Water plants' } });
    await waitFor(() => expect(puts).toHaveLength(2));
    expect(puts[1].routine[3].name).toBe('Water plants');
  });

  it('the minutes box can be cleared while typing', async () => {
    render(<ChainEditor startOpen saveDelay={0} />);
    await screen.findByDisplayValue('Shower');
    const box = screen.getByLabelText('minutes for Shower') as HTMLInputElement;
    fireEvent.change(box, { target: { value: '' } });
    expect(box.value).toBe('');
    fireEvent.change(box, { target: { value: '20' } });
    await waitFor(() => expect(puts.at(-1)?.routine[1].minutes).toBe(20));
  });

  it('a removed first step never leaves the new first step linked', async () => {
    render(<ChainEditor startOpen saveDelay={0} />);
    await screen.findByDisplayValue('Shower');
    fireEvent.click(screen.getAllByRole('button', { name: /any order/ })[0]); // link shower to feed cat
    fireEvent.click(screen.getByRole('button', { name: 'remove Feed cat' }));
    await waitFor(() => expect(puts.at(-1)?.routine).toHaveLength(2));
    expect(puts.at(-1).routine[0]).toMatchObject({ name: 'Shower', linked: false });
  });
});
