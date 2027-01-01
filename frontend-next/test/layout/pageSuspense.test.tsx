/**
 * The saved language must not reach a part of the page that has not hydrated yet:
 * create account, sign in and Marketplace (inside <Suspense>) threw a hydration
 * error on most visits after the first, once the Amharic words were cached (2027-01-01).
 */
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { act, useEffect } from 'react';
import { hydrateRoot, type Root } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { useTranslation } from 'react-i18next';
import PageSuspense from '@/components/PageSuspense';
import i18n, { ensureLanguage, setChosenLanguage } from '@/lib/i18n';
import en from '@/locales/en.json';
import am from '@/locales/am.json';

function Title() {
  const { t, i18n: current } = useTranslation();
  return <h1 lang={current.language}>{t('auth.signIn')}</h1>;
}

/** Switches as soon as the outer page is ready, before the part inside <Suspense> hydrates. */
function CachedLanguage() {
  useEffect(() => { void i18n.changeLanguage('am'); }, []);
  return null;
}

let root: Root | undefined;
let box: HTMLDivElement;
beforeEach(async () => {
  localStorage.clear();
  await ensureLanguage('am'); // a second visit: the words are already there
  box = document.createElement('div');
  document.body.append(box);
});
afterEach(async () => {
  await act(async () => root?.unmount());
  box.remove();
  localStorage.clear();
  await i18n.changeLanguage('en');
});

it('hydrates a late part in English, then shows the saved language, then follows the switch', async () => {
  box.innerHTML = renderToString(<><CachedLanguage /><PageSuspense><Title /></PageSuspense></>);
  const serverTitle = box.querySelector('h1');
  expect(serverTitle?.textContent).toBe(en.auth.signIn);

  const errors = vi.fn();
  await act(async () => {
    root = hydrateRoot(box, <><CachedLanguage /><PageSuspense><Title /></PageSuspense></>, { onRecoverableError: errors });
  });

  await vi.waitFor(() => expect(box.querySelector('h1')?.textContent).toBe(am.auth.signIn));
  expect(errors).not.toHaveBeenCalled();
  expect(box.querySelector('h1')).toBe(serverTitle); // the server's HTML was kept, not redrawn

  await act(async () => { await setChosenLanguage('en', null); });
  expect(box.querySelector('h1')?.textContent).toBe(en.auth.signIn);
});

it('pages use PageSuspense, not a plain <Suspense>', () => {
  const plain = ['app', 'views'].flatMap((dir) => (fs.readdirSync(dir, { recursive: true }) as string[])
    .filter((f) => f.endsWith('.tsx'))
    .map((f) => path.join(dir, f))
    .filter((f) => /<Suspense/.test(fs.readFileSync(f, 'utf8'))));
  expect(plain).toEqual([]);
});
