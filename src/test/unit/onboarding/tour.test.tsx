import React from 'react';
import { describe, it, expect, afterEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { Page } from '@/components/tv';
import { TOUR_KEY } from '@/components/tv/Tour';

describe('the tour', () => {
  afterEach(() => localStorage.clear());

  it('walks the tabs once, pointing at each, and remembers it was seen', () => {
    localStorage.removeItem(TOUR_KEY);
    const { unmount } = render(<Page active="today"><p>day</p></Page>);
    expect(screen.getByText('tour · 1 of 4')).toBeTruthy();
    const todayLinks = document.querySelectorAll('[data-tour="today"]');
    expect([...todayLinks].every(a => a.classList.contains('tv-tour-spot'))).toBe(true);
    fireEvent.click(screen.getByText('Next'));
    expect(screen.getByText('Plan', { selector: '.tv-tour__title' })).toBeTruthy();
    expect(document.querySelector('[data-tour="today"]')!.classList.contains('tv-tour-spot')).toBe(false);
    fireEvent.click(screen.getByText('Next'));
    fireEvent.click(screen.getByText('Next'));
    fireEvent.click(screen.getByText('Got it'));
    expect(screen.queryByRole('dialog', { name: 'a quick tour' })).toBeNull();
    unmount();
    render(<Page active="plan"><p>plan</p></Page>);
    expect(screen.queryByRole('dialog', { name: 'a quick tour' })).toBeNull();
  });

  it('one tap skips all of it', () => {
    localStorage.removeItem(TOUR_KEY);
    render(<Page active="settings"><p>x</p></Page>);
    fireEvent.click(screen.getByText('Skip the tour'));
    expect(screen.queryByRole('dialog', { name: 'a quick tour' })).toBeNull();
    expect(localStorage.getItem(TOUR_KEY)).toBe('done');
  });

  it('pages without the nav (sign-in, first run) never show it', () => {
    localStorage.removeItem(TOUR_KEY);
    render(<Page><p>x</p></Page>);
    expect(screen.queryByRole('dialog', { name: 'a quick tour' })).toBeNull();
  });
});
