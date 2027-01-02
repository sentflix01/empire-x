/** A notification is shown in the language the app is in (lib/notifications.ts). */
import { afterEach, expect, it, vi } from 'vitest';
import i18n from 'i18next';
vi.mock('@/lib/api/client', () => ({ default: {} }));
import { notificationText } from '@/lib/notifications';

const both = { title: 'New order: Coffee', body: 'Pay', title_am: 'አዲስ ትዕዛዝ፦ Coffee', body_am: 'ይክፈሉ' };
const inLanguage = (language: string) => { (i18n as { language: string }).language = language; };
afterEach(() => inLanguage('en'));

it('shows Amharic only when the app is in Amharic', () => {
  inLanguage('am');
  expect(notificationText(both)).toEqual({ title: 'አዲስ ትዕዛዝ፦ Coffee', body: 'ይክፈሉ' });
  for (const other of ['en', 'ti']) { inLanguage(other); expect(notificationText(both)).toEqual({ title: 'New order: Coffee', body: 'Pay' }); }
});

it('shows one saved in English only as it is', () => {
  inLanguage('am');
  expect(notificationText({ title: 'Old', body: null, title_am: null, body_am: null })).toEqual({ title: 'Old', body: '' });
});
