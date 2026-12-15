/**
 * A react-i18next stand-in for tests that renders the real English from
 * locales/en.json (with {{name}} values and _one/_other plurals filled in),
 * so tests can look for the words people see.
 *
 *   vi.mock('react-i18next', async () => (await import('@/test/utils/i18nMock')).reactI18nextMock);
 */
import React from 'react';
import en from '@/locales/en.json';

type Components = Record<string, React.ReactElement> | React.ReactElement[];

/** Turns "Photo by <a>Ann</a>" into text and elements, using the given components for each tag. */
function withComponents(text: string, components?: Components): React.ReactNode {
  const parse = (src: string): React.ReactNode[] => {
    const out: React.ReactNode[] = [];
    const re = /<(\w+)\s*(\/?)>/g;
    let last = 0;
    let m: RegExpExecArray | null;
    while ((m = re.exec(src))) {
      out.push(src.slice(last, m.index));
      const [, name, selfClosing] = m;
      const el = components ? (components as Record<string, React.ReactElement>)[name] : undefined;
      let inner: React.ReactNode[] = [];
      if (!selfClosing) {
        const close = src.indexOf(`</${name}>`, re.lastIndex);
        const end = close === -1 ? src.length : close;
        inner = parse(src.slice(re.lastIndex, end));
        re.lastIndex = close === -1 ? src.length : close + name.length + 3;
      }
      out.push(el ? React.cloneElement(el, { key: out.length }, ...inner) : React.createElement(React.Fragment, { key: out.length }, ...inner));
      last = re.lastIndex;
    }
    out.push(src.slice(last));
    return out.filter((n) => n !== '');
  };
  return React.createElement(React.Fragment, null, ...parse(text));
}

type Vars = Record<string, unknown> & { count?: number; defaultValue?: string };

function lookup(key: string): unknown {
  return key.split('.').reduce<unknown>((o, part) => (o && typeof o === 'object' ? (o as Record<string, unknown>)[part] : undefined), en);
}

export function t(key: string, defaultOrVars?: string | Vars, maybeVars?: Vars): string {
  const vars: Vars = (typeof defaultOrVars === 'object' ? defaultOrVars : maybeVars) ?? {};
  const fallback = typeof defaultOrVars === 'string' ? defaultOrVars : vars.defaultValue;
  const plural = typeof vars.count === 'number' ? lookup(`${key}_${vars.count === 1 ? 'one' : 'other'}`) : undefined;
  const raw = plural ?? lookup(key) ?? fallback ?? key;
  return String(raw).replace(/\{\{\s*(\w+)\s*\}\}/g, (_, name: string) => String(vars[name] ?? ''));
}

const i18n = { language: 'en', changeLanguage: async () => undefined, on: () => undefined, off: () => undefined, t };

export const reactI18nextMock = {
  useTranslation: () => ({ t, i18n }),
  // With an i18nKey, the English from en.json with its values filled in. Tags such as <b> or <a>
  // become the matching element from `components` (so links stay links); unknown tags are left out.
  Trans: ({ children, i18nKey, values, components }: { children?: unknown; i18nKey?: string; values?: Vars; components?: Components }) =>
    i18nKey ? withComponents(t(i18nKey, values ?? {}), components) : children,
  initReactI18next: { type: '3rdParty', init: () => undefined },
};
