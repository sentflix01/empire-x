/**
 * A react-i18next stand-in for tests that renders the real English from
 * locales/en.json (with {{name}} values and _one/_other plurals filled in),
 * so tests can look for the words people see.
 *
 *   vi.mock('react-i18next', async () => (await import('@/test/utils/i18nMock')).reactI18nextMock);
 */
import en from '@/locales/en.json';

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
  // With an i18nKey, the English from en.json with its values filled in and tags such as <b> left out.
  Trans: ({ children, i18nKey, values }: { children?: unknown; i18nKey?: string; values?: Vars }) =>
    i18nKey ? t(i18nKey, values ?? {}).replace(/<\/?\w+\s*\/?>/g, '') : children,
  initReactI18next: { type: '3rdParty', init: () => undefined },
};
