/**
 * Landing page on phones: the floating buttons tuck into the side margin while
 * the visitor scrolls down and come back on scrolling up (DECISIONS 2026-12-29,
 * "On phones the landing page's floating buttons tuck aside while you scroll down").
 */
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';

let pathname = '/landing';
vi.mock('next/navigation', () => ({ usePathname: () => pathname }));
vi.mock('@/lib/api/client', () => ({ default: { get: vi.fn(), post: vi.fn() } }));
vi.mock('@/lib/AuthContext', () => ({ useAuth: () => ({ user: null }) }));
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'en' } }) }));

import AiAssistant from '@/components/AiAssistant';

const set = (target: object, key: string, value: number) => Object.defineProperty(target, key, { configurable: true, value });
const scrollTo = (y: number) => act(() => { set(window, 'scrollY', y); fireEvent.scroll(window); });
const assistant = () => screen.getByRole('button', { name: 'ai.launcher' });
const guide = () => screen.getByRole('button', { name: 'Page guide' });
const tap = (button: HTMLElement) => { fireEvent.pointerDown(button, { button: 0 }); fireEvent.pointerUp(button); fireEvent.click(button); };

describe('floating buttons on the landing page', () => {
  beforeEach(() => {
    pathname = '/landing';
    localStorage.clear();
    localStorage.setItem('nodbusiness_page_guide_enabled', 'true');
    set(window, 'innerWidth', 375);
    set(window, 'innerHeight', 667);
    set(window, 'scrollY', 0);
    set(document.documentElement, 'scrollHeight', 5000);
  });
  afterEach(() => {
    cleanup();
    Reflect.deleteProperty(document.documentElement, 'scrollHeight');
  });

  it('shows the words first, tucks both on scrolling down and brings both back on scrolling up', () => {
    render(<AiAssistant />);
    scrollTo(100);
    expect(assistant()).not.toHaveAttribute('data-tucked');
    scrollTo(400);
    expect(assistant()).toHaveAttribute('data-tucked');
    expect(guide()).toHaveAttribute('data-tucked');
    // A tiny move up is not a change of direction.
    scrollTo(396);
    expect(assistant()).toHaveAttribute('data-tucked');
    scrollTo(380);
    expect(assistant()).not.toHaveAttribute('data-tucked');
    expect(guide()).not.toHaveAttribute('data-tucked');
    scrollTo(400);
    expect(assistant()).toHaveAttribute('data-tucked');
  });

  it('the first tap on a tucked button brings both back, the second one opens it', () => {
    const openGuide = vi.fn();
    window.addEventListener('nodbusiness:open-page-guide', openGuide);
    render(<AiAssistant />);
    scrollTo(400);
    tap(guide());
    expect(openGuide).not.toHaveBeenCalled();
    expect(guide()).not.toHaveAttribute('data-tucked');
    expect(assistant()).not.toHaveAttribute('data-tucked');
    tap(guide());
    expect(openGuide).toHaveBeenCalledTimes(1);
    window.removeEventListener('nodbusiness:open-page-guide', openGuide);

    scrollTo(800);
    tap(assistant());
    expect(screen.queryByTestId('ai-assistant-panel')).toBeNull();
    tap(assistant());
    expect(screen.getByTestId('ai-assistant-panel')).toBeInTheDocument();
  });

  it('opens at once from the keyboard, which sends no pointer', () => {
    render(<AiAssistant />);
    scrollTo(400);
    fireEvent.click(assistant());
    expect(screen.getByTestId('ai-assistant-panel')).toBeInTheDocument();
  });

  it("does not take Safari's bounce at the end of the page for scrolling up", () => {
    render(<AiAssistant />);
    scrollTo(4333);
    scrollTo(4400);
    scrollTo(4340);
    expect(assistant()).toHaveAttribute('data-tucked');
  });

  it.each([
    ['in the same scroll event', []],
    ['one scroll event later', [400]],
  ])('does not take the page getting shorter above the reader for scrolling up (%s)', (_name, before) => {
    // Safari's engine in CI: the hero lost a line (26 px), and scroll anchoring moved the page up by 26 px.
    render(<AiAssistant />);
    scrollTo(400);
    set(document.documentElement, 'scrollHeight', 4974);
    before.forEach(scrollTo);
    scrollTo(374);
    expect(assistant()).toHaveAttribute('data-tucked');
    // Scrolling up still brings them back.
    scrollTo(360);
    expect(assistant()).not.toHaveAttribute('data-tucked');
  });

  it.each([
    ['a button someone dragged elsewhere', () => localStorage.setItem('nodbusiness_ai_pos', JSON.stringify({ x: 20, y: 300 }))],
    ['computers', () => set(window, 'innerWidth', 1280)],
    ['other pages', () => { pathname = '/feed'; }],
  ])('leaves %s alone', (_name, arrange) => {
    arrange();
    render(<AiAssistant />);
    scrollTo(400);
    scrollTo(900);
    expect(assistant()).not.toHaveAttribute('data-tucked');
  });
});
