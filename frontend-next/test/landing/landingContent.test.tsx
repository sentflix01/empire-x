/**
 * Landing page (decision "Landing page: showroom-first hero and one type
 * scale"): one h1 with the value in three lines, one call-to-action order,
 * the full videos load only on request, no invented numbers, and the
 * language switch changes the words. The hero's video slider follows the
 * decision of 2026-12-22, "Landing hero: a video slider with four real-app
 * previews".
 */
import { CONTACT_EMAIL, LEGAL_ADDRESS } from '@/lib/legalIdentity';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, within, act, fireEvent } from '@testing-library/react';
import React from 'react';

vi.mock('@/components/landing/TryDemoButton', () => ({ default: ({ className, label }: { className?: string; label?: string }) => <button type="button" className={className}>{label}</button> }));
vi.mock('@/components/landing/LandingControls', () => ({ LandingPreferences: () => <div data-testid="prefs" /> }));
vi.mock('@/components/promo/PromoVideo', () => ({ default: ({ clip }: { clip: { small: { poster: string } } }) => <div data-testid="landing-loop" data-poster={clip.small.poster} /> }));

import i18n from '@/lib/i18n';
import am from '@/locales/am.json';
import LandingContent from '@/components/landing/LandingContent';

afterEach(async () => { await act(async () => { await i18n.changeLanguage('en'); }); });

describe('LandingContent', () => {
  it('has exactly one short h1: build it, connect and share it, buy or sell it', () => {
    render(<LandingContent templateCount={20} />);
    const h1s = screen.getAllByRole('heading', { level: 1 });
    expect(h1s).toHaveLength(1);
    expect(h1s[0]).toHaveTextContent('Post a photo. Get a website.');
    expect(h1s[0]).not.toHaveTextContent('Merchant Commerce');
  });

  it('fits the hero in one screen, except where it grows to hold the slider: the turning globe logo, sized by width and height', () => {
    render(<LandingContent templateCount={20} />);
    const hero = screen.getByTestId('landing-hero');
    // One screen tall, header included (owner, 2026-11-14); on phones and tablets at least 600 px
    // tall it grows to hold the whole video slider (owner, 2026-12-22).
    expect(hero).toHaveClass('h-[100svh]', 'overflow-hidden', 'pt-16', 'max-lg:[@media(min-height:600px)]:h-auto', 'max-lg:[@media(min-height:600px)]:min-h-[100svh]');
    // Dark in both themes: only "Start free" follows the theme (owner, 2026-11-14).
    expect(hero.className).not.toMatch(/(^|\s)dark:/);
    expect(hero).toHaveClass('text-white');
    // Left-aligned with the headline; grows with the screen width.
    const logo = within(hero).getByTestId('globe-logo');
    expect(logo).not.toHaveClass('mx-auto');
    // Smaller in the preview (landing review 2026-12-24), so the headline leads.
    expect(logo).toHaveClass('w-[clamp(3rem,min(15vw,11svh),4.5rem)]');
    // Option A (owner, 25 Dec 2026): the line says both sides, live to followers, change any time,
    // sell and buy. Shown whole from the first paint, so it never delays the largest paint. It shows
    // on phones; only very short (landscape) screens hide it.
    const lead = within(hero).getByTestId('hero-type');
    expect(lead).toHaveTextContent("Write a few words, and your website goes live in your followers' feed. Change it any time. Offer your products and services and find what you need: here everyone gives and gets.");
    // The idea as three steps, hidden where the hero must fit one short screen.
    const steps = within(hero).getByRole('list', { name: 'How it works' });
    expect(steps.tagName).toBe('OL');
    expect(within(steps).getAllByRole('listitem').map((li) => li.textContent?.replace(/^\d/, ''))).toEqual(['Post photos and write', "It's live for your followers", 'Offer and find']);
    expect(steps).toHaveClass('[@media(max-height:699px)]:hidden');
    // The buyer one-liner moved to the two-feeds section.
    expect(screen.getByTestId('landing-feeds')).toHaveTextContent('Connect with friends, and discover, chat with, order from and book local businesses');
    // What the product is, with no border (owner, 25 Dec 2026: "Social business network").
    expect(within(hero).getByText('Social business network')).toBeInTheDocument();
    // One colour, the logo blue, with no gradient; and no "Made in Addis Ababa" (owner, 25 Dec 2026).
    expect(hero).toHaveClass('bg-brand-blue');
    expect(hero.className).not.toMatch(/gradient|hero-navy/);
    expect(hero).not.toHaveTextContent('Made in Addis Ababa');
    expect(hero).toHaveTextContent('Free to start · Paid straight to you');
    // The owner's "two skills" line moved to the demo shops, where it is about building.
    expect(screen.getByTestId('landing-demos')).toHaveTextContent('Two skills you already have, posting photos and writing');
    expect(lead.closest('p')!.className).toContain('[@media(max-height:419px)]:hidden');
    expect(within(hero).queryByText(/Share your moments/)).toBeNull();
    expect(within(hero).queryByText('Social + commerce in one app')).toBeNull();
  });

  it('shows the video slider in the hero on desktop and on tall phones, and a list under it on short phones', () => {
    render(<LandingContent templateCount={20} />);
    const hero = screen.getByTestId('landing-hero');
    expect(within(hero).getByTestId('hero-media')).toHaveClass('hidden', 'lg:block');
    expect(within(within(hero).getByTestId('hero-media')).getByTestId('desk-slider')).toBeInTheDocument();
    expect(within(hero).getByTestId('hero-shot')).toHaveClass('hidden', 'max-lg:[@media(min-height:600px)]:block', 'lg:hidden');
    const below = screen.getByTestId('landing-media-mobile');
    expect(below).toHaveClass('lg:hidden', 'max-lg:[@media(min-height:600px)]:hidden');
    expect(below.compareDocumentPosition(hero) & Node.DOCUMENT_POSITION_PRECEDING).toBeTruthy();
  });

  it('keeps Sign in in the header at every width; header Start free from sm up', () => {
    render(<LandingContent templateCount={20} />);
    const nav = screen.getByRole('navigation', { name: 'Main' });
    expect(within(nav).getByRole('link', { name: 'Sign in' })).toHaveAttribute('href', '/login');
    const start = within(nav).getByRole('link', { name: 'Try it free' });
    expect(start).toHaveClass('hidden', 'sm:inline-flex');
  });

  it('orders the actions: Try it free and Discover near you, then See a demo account, then Explore as guest', () => {
    render(<LandingContent templateCount={20} />);
    const hero = screen.getByRole('heading', { level: 1 }).closest('section')!;
    // Two doors for everyone (owner, 25 Dec 2026): not everyone sells, and visitors look for services too.
    const start = within(hero).getByRole('link', { name: /Try it free/ });
    expect(start).toHaveAttribute('href', '/register');
    const shop = within(hero).getByRole('link', { name: /Discover near you/ });
    expect(shop).toHaveAttribute('href', '/nearby');
    expect(start.compareDocumentPosition(shop) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    const demo = within(hero).getByRole('button', { name: 'See a demo account' });
    const guest = within(hero).getByRole('link', { name: /explore as a guest/ });
    expect(guest).toHaveAttribute('href', '/feed');
    expect(start.compareDocumentPosition(demo) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(demo.compareDocumentPosition(guest) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('offers the four videos without loading any, and never shows their length', () => {
    const { container } = render(<LandingContent templateCount={20} />);
    // The slider shows one title at a time: "Watch how it works" on the phone slider and on the
    // desktop slider, plus the short-phone list and the small link under the guest link.
    expect(screen.getAllByRole('button', { name: /Watch how it works/ })).toHaveLength(4);
    const list = screen.getByTestId('landing-media-mobile');
    for (const name of [/Watch how it works/, /For business owners/, /For customers/, /Selling tools/]) {
      expect(within(list).getByRole('button', { name })).toBeInTheDocument();
    }
    expect(screen.queryByTestId('promo-guide-video')).toBeNull();
    // No "3 min", "4 min" or "1 min" anywhere (owner, 2026-12-22: lengths discourage people).
    expect(container.textContent).not.toMatch(/\d+\s*min\b/);
  });

  it.each([['hero-shot', 'hero'], ['desk-slider', 'desk']])('the %s slider: four videos, arrows only where there is a video, title follows', (testId, id) => {
    render(<LandingContent templateCount={20} />);
    const slider = screen.getByTestId(testId);
    expect(slider).toHaveAttribute('role', 'region');
    expect(slider).toHaveAttribute('aria-label', 'Watch');
    const prev = within(slider).getByTestId(`${id}-prev`);
    const next = within(slider).getByTestId(`${id}-next`);
    expect(prev).toHaveAccessibleName('Previous video');
    expect(next).toHaveAccessibleName('Next video');
    expect(within(slider).getByTestId(`${id}-dots`).children).toHaveLength(4);
    const slide = () => within(slider).getByRole('group');
    const steps: [RegExp, boolean, boolean, string][] = [
      [/Watch how it works/, true, false, 'start'],
      [/For business owners/, false, false, 'owner'],
      [/For customers/, false, false, 'customer'],
      [/Selling tools/, false, true, 'selling'],
    ];
    steps.forEach(([title, prevOff, nextOff, preview], n) => {
      expect(slide()).toHaveAccessibleName(`Video ${n + 1} of 4`);
      expect(within(slider).getByRole('button', { name: title })).toBeInTheDocument();
      // aria-disabled, not disabled, so a focused arrow keeps focus at the first and last video.
      expect(prev).not.toBeDisabled();
      expect(next).not.toBeDisabled();
      expect(prev).toHaveAttribute('aria-disabled', String(prevOff));
      expect(next).toHaveAttribute('aria-disabled', String(nextOff));
      // The phone plays that video's real-app preview (silent, 18 s), not the full video.
      expect(within(slider).getByTestId('landing-loop')).toHaveAttribute('data-poster', `/promo/hero-${preview}-360x640-v1-poster.webp`);
      if (n < 3) fireEvent.click(next);
    });
    // Pressing an unavailable arrow does nothing; going back works.
    fireEvent.click(next);
    expect(slide()).toHaveAccessibleName('Video 4 of 4');
    fireEvent.click(prev);
    expect(within(slider).getByRole('button', { name: /For customers/ })).toBeInTheDocument();
  });

  it('changes video on a swipe of the phone, not on a tap or a page scroll', () => {
    render(<LandingContent templateCount={20} />);
    const slider = screen.getByTestId('hero-shot');
    const phone = within(slider).getByRole('group');
    fireEvent.touchStart(phone, { touches: [{ clientX: 200, clientY: 400 }] });
    fireEvent.touchEnd(phone, { changedTouches: [{ clientX: 190, clientY: 400 }] });
    expect(phone).toHaveAccessibleName('Video 1 of 4');
    fireEvent.touchStart(phone, { touches: [{ clientX: 200, clientY: 400 }] });
    fireEvent.touchEnd(phone, { changedTouches: [{ clientX: 100, clientY: 400 }] });
    expect(within(slider).getByRole('group')).toHaveAccessibleName('Video 2 of 4');
    fireEvent.touchStart(phone, { touches: [{ clientX: 100, clientY: 400 }] });
    fireEvent.touchEnd(phone, { changedTouches: [{ clientX: 220, clientY: 400 }] });
    expect(within(slider).getByRole('group')).toHaveAccessibleName('Video 1 of 4');
    // A diagonal page scroll that starts on the phone (more up than sideways) changes nothing,
    // even when it moves sideways further than a swipe needs.
    fireEvent.touchStart(phone, { touches: [{ clientX: 200, clientY: 500 }] });
    fireEvent.touchEnd(phone, { changedTouches: [{ clientX: 140, clientY: 380 }] });
    expect(within(slider).getByRole('group')).toHaveAccessibleName('Video 1 of 4');
    fireEvent.touchStart(phone, { touches: [{ clientX: 200, clientY: 500 }] });
    fireEvent.touchEnd(phone, { changedTouches: [{ clientX: 120, clientY: 460 }] });
    expect(within(slider).getByRole('group')).toHaveAccessibleName('Video 2 of 4');
  });

  it('keeps the small Watch link for short phones only, and puts each extra clip in the section about it', () => {
    render(<LandingContent templateCount={20} />);
    const hero = screen.getByTestId('landing-hero');
    const small = within(hero).getAllByRole('button', { name: /Watch how it works/ }).find((el) => !el.closest('[role="region"]'))!;
    expect(small).toHaveClass('lg:hidden', '[@media(max-height:500px)]:hidden', 'max-lg:[@media(min-height:600px)]:hidden');
    // No separate "More features" list since the landing review of 2026-12-24: each clip sits
    // where its subject is.
    expect(screen.queryByTestId('landing-more-features')).toBeNull();
    expect(within(screen.getByTestId('landing-demos')).getByRole('button', { name: /Try it first/ })).toBeInTheDocument();
    expect(within(screen.getByRole('region', { name: /From showroom to payment/ })).getByRole('button', { name: /Safe and private/ })).toBeInTheDocument();
    expect(within(screen.getByRole('region', { name: /For every kind of business/ })).getByRole('button', { name: /More kinds of business/ })).toBeInTheDocument();
    expect(within(screen.getByTestId('landing-demos')).getByRole('button', { name: /Track an order/ })).toBeInTheDocument();
    // Selling tools is the slider's 4th video, so it is not repeated below the hero.
    for (const id of ['landing-demos', 'landing-trust', 'landing-audience']) expect(within(document.querySelector(`[aria-labelledby="${id}"]`) as HTMLElement).queryByRole('button', { name: /Selling tools/ })).toBeNull();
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
    i18n.addResource('am', 'translation', 'landing.heroPostPhoto', 'AM-HERO');
    render(<LandingContent templateCount={20} />);
    await act(async () => { await i18n.changeLanguage('am'); });
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('AM-HERO');
  });

  it('serves the demo photos from this site and credits the photographers', () => {
    const { container } = render(<LandingContent templateCount={20} />);
    const demos = screen.getByTestId('landing-demos');
    const imgs = [...demos.querySelectorAll('img')].filter((img) => !img.getAttribute('src')!.startsWith('data:'));
    expect(imgs).toHaveLength(3);
    for (const img of imgs) expect(img.getAttribute('src')).toMatch(/^\/landing\/demo-[a-z]+-800\.webp$/);
    expect(container.innerHTML).not.toContain('images.unsplash.com');
    expect(demos).toHaveTextContent('Photos: Daniel Lincoln, visualsofdana, Adam Winger.');
    // A service among the demos, not only products (owner, 25 Dec 2026).
    expect(demos).toHaveTextContent('Salon · Services and bookings');
    // Stacked on phones, three across from tablets: nothing hidden behind a swipe (owner, 24 Dec 2026).
    const row = within(demos).getByRole('list', { name: 'Demo websites' });
    expect(row).toHaveClass('grid', 'md:grid-cols-3');
    expect(row.className).not.toMatch(/overflow-x-auto|snap-x/);
    // Each photo has a blurred inline copy under it while it loads.
    expect(demos.querySelectorAll('img[src^="data:image/webp"]')).toHaveLength(3);
  });

  it('never shows the proof placeholders outside preview builds', () => {
    render(<LandingContent templateCount={20} />);
    expect(screen.queryByTestId('landing-proof')).toBeNull();
    expect(screen.queryByText(/Placeholder: real reviews/)).toBeNull();
  });

  it('answers the first questions with documented facts only', () => {
    render(<LandingContent templateCount={20} />);
    const faq = screen.getByRole('region', { name: 'Questions before you start' });
    expect(faq.querySelectorAll('details')).toHaveLength(7);
    // No commission and no money held (decision 2026-10-16); the prices (decision 2026-12-23).
    expect(faq).toHaveTextContent('There is no commission on sales.');
    expect(faq).toHaveTextContent('Premium (700 Birr a month) and Pro (1,500 Birr a month)');
    expect(within(faq).getByRole('link', { name: 'nodbusinesses@gmail.com' })).toHaveAttribute('href', expect.stringMatching(/^mailto:/));
  });

  it('calls it the Social feed in Amharic too', async () => {
    // The app loads am.json when it is needed; an earlier test's added text would stop that here.
    i18n.addResourceBundle('am', 'translation', am, true, true);
    render(<LandingContent templateCount={20} />);
    await act(async () => { await i18n.changeLanguage('am'); });
    expect(screen.getByTestId('landing-feeds')).toHaveTextContent('ቀንዎን በማኅበራዊ ገጹ');
    expect(document.body.innerHTML).toContain('ማኅበራዊ ገጽ ለጓደኞች');
    expect(document.body.innerHTML).not.toMatch(/የግል ገጽ|በግል ገጹ/);
  });

  it('states the core idea: the main features in one section, and one app with two feeds', () => {
    render(<LandingContent templateCount={20} />);
    // Everything in one app (owner, 25 Dec 2026): eight features, each one that exists.
    const features = screen.getByRole('region', { name: 'Everything in one app.' });
    expect(within(features).getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual([
      'Your website from a post', 'Live for your followers', 'Change it any time', 'Offer anything',
      'Two feeds', 'Orders and bookings', 'Paid straight to you', 'Chat and reviews',
    ]);
    expect(features).toHaveTextContent('Products, services, bookings, or simply your CV.');
    // The sections it replaced, which repeated each other, are gone.
    expect(screen.queryByRole('region', { name: 'Selling in chats?' })).toBeNull();
    expect(screen.queryByRole('heading', { name: 'In every account' })).toBeNull();
    expect(screen.queryByRole('heading', { name: 'One app to build, connect, buy and sell.' })).toBeNull();
    const feeds = screen.getByRole('region', { name: 'One app, two feeds.' });
    // Screens of the real app, each with its own tab of the Social | Business switch active
    // (owner, 25 Dec 2026).
    expect(within(feeds).getByRole('img', { name: /Social tab selected/ })).toHaveAttribute('src', '/landing/feed-social-360.webp');
    expect(within(feeds).getByRole('img', { name: /Business tab selected/ })).toHaveAttribute('src', '/landing/feed-business-360.webp');
    // The Social screen shows a post's menu open on Personal Profile / Business Profile, and a line
    // under the screens names it (owner, 25 Dec 2026: people "can toggle easily").
    expect(within(feeds).getByRole('img', { name: /Personal Profile and his Business Profile/ })).toBeInTheDocument();
    expect(within(feeds).getByTestId('landing-feeds-toggle')).toHaveTextContent('On every post, switch between the person and their business in one tap.');
    expect(feeds).toHaveTextContent('Friends bring discovery.');
    // The left caption matches the Social tab (owner, 25 Dec 2026); the right one stays "Business feed".
    expect([...feeds.querySelectorAll('figcaption')].map((c) => c.textContent)).toEqual(['Social feed', 'Business feed']);
    // The sentences use the same name as the caption (owner, 29 Dec 2026).
    expect(feeds).toHaveTextContent('Share your day with friends in the Social feed.');
    expect(features).toHaveTextContent('The Social feed for friends');
    expect(document.body.innerHTML).not.toContain('Personal feed');
    // Buyers can order and book as guests (decision 2026-10-16), not only look.
    expect(screen.getByTestId('landing-demos')).toHaveTextContent('order or book without an account');
    expect(screen.getByRole('heading', { name: 'Looking for something?' })).toBeInTheDocument();
    // The section order tells the story: hero, features, two feeds, then the demo websites.
    const order = ['landing-hero', 'landing-features', 'landing-feeds', 'landing-demos'].map((id) => screen.getByTestId(id));
    for (let i = 1; i < order.length; i++) expect(order[i - 1].compareDocumentPosition(order[i]) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('names no other platform, payment provider, bank or photo site (owner, 25 Dec 2026)', async () => {
    const names = /Telebirr|telebirr|\bbank\b|\bBank\b|\bCBE\b|Chapa|Unsplash|Telegram|TikTok|Facebook|Instagram|WhatsApp|YouTube|Google|ቴሌብር|ባንክ/;
    const { container } = render(<LandingContent templateCount={20} />);
    expect(container.textContent).not.toMatch(names);
    await act(async () => { await i18n.changeLanguage('am'); });
    expect(container.textContent).not.toMatch(names);
    await act(async () => { await i18n.changeLanguage('en'); });
  });
});
