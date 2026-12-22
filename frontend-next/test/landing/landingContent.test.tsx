/**
 * Landing page (decision "Landing page: showroom-first hero and one type
 * scale"): one h1 with the value in three lines, one call-to-action order,
 * the two full videos load only on request, no invented numbers, and the
 * language switch changes the words.
 */
import { CONTACT_EMAIL, LEGAL_ADDRESS } from '@/lib/legalIdentity';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, within, act } from '@testing-library/react';
import React from 'react';

vi.mock('@/components/landing/TryDemoButton', () => ({ default: ({ className, label }: { className?: string; label?: string }) => <button type="button" className={className}>{label}</button> }));
vi.mock('@/components/landing/LandingControls', () => ({ LandingPreferences: () => <div data-testid="prefs" /> }));
vi.mock('@/components/promo/PromoVideo', () => ({ default: ({ clip }: { clip: { small: { poster: string } } }) => <div data-testid="landing-loop" data-poster={clip.small.poster} /> }));

import i18n from '@/lib/i18n';
import LandingContent from '@/components/landing/LandingContent';

afterEach(async () => { await act(async () => { await i18n.changeLanguage('en'); }); });

describe('LandingContent', () => {
  it('has exactly one short h1: build it, connect and share it, buy or sell it', () => {
    render(<LandingContent templateCount={20} />);
    const h1s = screen.getAllByRole('heading', { level: 1 });
    expect(h1s).toHaveLength(1);
    expect(h1s[0]).toHaveTextContent('Build it. Connect & share it. Buy or sell it.');
    expect(h1s[0]).not.toHaveTextContent('Merchant Commerce');
  });

  it('fits the hero in one screen: the turning globe logo, sized by width and height', () => {
    render(<LandingContent templateCount={20} />);
    const hero = screen.getByTestId('landing-hero');
    // Exactly one screen tall, header included; never taller (owner, 2026-11-14).
    expect(hero).toHaveClass('h-[100svh]', 'overflow-hidden', 'pt-16');
    // Dark in both themes: only "Start free" follows the theme (owner, 2026-11-14).
    expect(hero.className).not.toMatch(/(^|\s)dark:/);
    expect(hero).toHaveClass('text-white');
    // Left-aligned with the headline; grows with the screen width.
    const logo = within(hero).getByTestId('globe-logo');
    expect(logo).not.toHaveClass('mx-auto');
    expect(logo).toHaveClass('w-[clamp(4.5rem,min(30vw,24svh),16rem)]');
    // The lead shows on phones; only very short (landscape) screens hide it.
    const lead = within(hero).getByText(/Share your moments/);
    expect(lead.className).toContain('[@media(max-height:419px)]:hidden');
    expect(within(hero).queryByText('Social + commerce in one app')).toBeNull();
  });

  it('shows the phone video in the hero on desktop and right under it on phones and tablets', () => {
    render(<LandingContent templateCount={20} />);
    expect(within(screen.getByTestId('landing-hero')).getByTestId('hero-media')).toHaveClass('hidden', 'lg:block');
    const below = screen.getByTestId('landing-media-mobile');
    expect(below).toHaveClass('lg:hidden');
    expect(below.compareDocumentPosition(screen.getByTestId('landing-hero')) & Node.DOCUMENT_POSITION_PRECEDING).toBeTruthy();
  });

  it('keeps Sign in in the header at every width; header Start free from sm up', () => {
    render(<LandingContent templateCount={20} />);
    const nav = screen.getByRole('navigation', { name: 'Main' });
    expect(within(nav).getByRole('link', { name: 'Sign in' })).toHaveAttribute('href', '/login');
    const start = within(nav).getByRole('link', { name: 'Start free' });
    expect(start).toHaveClass('hidden', 'sm:inline-flex');
  });

  it('orders the actions: Start free, then Try demo, then Explore as guest', () => {
    render(<LandingContent templateCount={20} />);
    const hero = screen.getByRole('heading', { level: 1 }).closest('section')!;
    const start = within(hero).getByRole('link', { name: /Start free/ });
    expect(start).toHaveAttribute('href', '/register');
    const demo = within(hero).getByRole('button', { name: 'Try demo' });
    const guest = within(hero).getByRole('link', { name: /explore as a guest/ });
    expect(guest).toHaveAttribute('href', '/feed');
    expect(start.compareDocumentPosition(demo) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(demo.compareDocumentPosition(guest) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('offers the three audience videos without loading any', () => {
    render(<LandingContent templateCount={20} />);
    // One copy in the desktop hero, one in the section under it for phones and tablets, the
    // Get started video once more as a small link under the phone hero's buttons (short phones),
    // and on the phone with the real app (phones and tablets at least 600 px tall).
    expect(screen.getAllByRole('button', { name: /Watch how it works/ })).toHaveLength(4);
    expect(screen.getAllByRole('button', { name: /For business owners/ })).toHaveLength(2);
    expect(screen.getAllByRole('button', { name: /For customers/ })).toHaveLength(2);
    expect(screen.queryByTestId('promo-guide-video')).toBeNull();
  });

  it('shows a phone with the real app under the actions on phones and tablets at least 600 px tall', () => {
    render(<LandingContent templateCount={20} />);
    const hero = screen.getByTestId('landing-hero');
    const shot = within(hero).getByTestId('hero-shot');
    // Hidden by default and on desktop; shown below lg on screens at least 600 px tall.
    expect(shot).toHaveClass('hidden', 'max-lg:[@media(min-height:600px)]:block', 'lg:hidden');
    const guest = within(hero).getByRole('link', { name: /explore as a guest/ });
    expect(guest.compareDocumentPosition(shot) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    // A still of the real app, decorative and lazy (never fetched where it is hidden); no video.
    const img = shot.querySelector('img')!;
    expect(img).toHaveAttribute('src', '/promo/hero-shop-360x640-v1.webp');
    expect(img).toHaveAttribute('alt', '');
    expect(img).toHaveAttribute('loading', 'lazy');
    expect(within(shot).queryByTestId('landing-loop')).toBeNull();
    expect(within(shot).getByRole('button', { name: /Watch how it works/ })).toBeInTheDocument();
    // The small Watch link steps aside where the phone shows, so there is one Watch cue, not two.
    const small = within(hero).getAllByRole('button', { name: /Watch how it works/ }).find((el) => !shot.contains(el) && !el.closest('[data-testid="hero-media"]'))!;
    expect(small).toHaveClass('max-lg:[@media(min-height:600px)]:hidden');
  });

  it('offers the feature clips in a More features section, without loading any', () => {
    render(<LandingContent templateCount={20} />);
    const more = screen.getByRole('region', { name: 'More features' });
    expect(within(more).getByRole('button', { name: /Selling tools/ })).toHaveTextContent('1 min');
    expect(screen.queryByTestId('promo-guide-video')).toBeNull();
  });

  it('states only numbers it is given, not invented statistics', () => {
    const { container } = render(<LandingContent templateCount={17} />);
    expect(container).toHaveTextContent('17 ready templates');
    expect(container.textContent).not.toMatch(/27\+|24\/7/);
  });

  it('has header, one main with the skip-link target, and footer landmarks', () => {
    const { container } = render(<LandingContent templateCount={20} />);
    expect(container.querySelectorAll('main#main-content')).toHaveLength(1);
    expect(container.querySelector('header')).not.toBeNull();
    expect(container.querySelector('footer')).not.toBeNull();
  });

  it('links every public policy and says who runs the site and how to reach them (re-audit F-064)', () => {
    const { container } = render(<LandingContent templateCount={20} />);
    const footer = container.querySelector('footer')!;
    const hrefs = [...footer.querySelectorAll('a')].map((a) => a.getAttribute('href'));
    for (const tab of ['privacy', 'terms', 'cookies', 'refunds', 'accessibility']) expect(hrefs).toContain(`/service-agreement?tab=${tab}`);
    expect(hrefs).toContain('/community-guidelines');
    const contact = [...footer.querySelectorAll('a')].find((a) => a.getAttribute('href')?.startsWith('mailto:'));
    expect(contact?.getAttribute('href')).toContain(CONTACT_EMAIL);
    expect(footer).toHaveTextContent(LEGAL_ADDRESS);
  });

  it('changes its words with the language', async () => {
    i18n.addResource('am', 'translation', 'landing.heroBuild', 'AM-HERO');
    render(<LandingContent templateCount={20} />);
    await act(async () => { await i18n.changeLanguage('am'); });
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('AM-HERO');
  });
});
