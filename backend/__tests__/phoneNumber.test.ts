import { providerNumberToE164, toE164 } from '../lib/phoneNumber';

it('writes every spelling of an Ethiopian number the same way', () => {
  for (const n of ['0911223344', '911223344', '+251911223344', '251 911 22 33 44', '00251911223344', '+2510911223344']) expect(toE164(n)).toBe('+251911223344');
  expect(toE164('0711223344')).toBe('+251711223344');
  expect(toE164('abc')).toBeNull();
});

it('takes Telegram and WhatsApp numbers as international, never as Ethiopian', () => {
  expect(providerNumberToE164('251911223344')).toBe('+251911223344');
  expect(providerNumberToE164('+14155550123')).toBe('+14155550123');
  expect(providerNumberToE164('911223344')).toBe('+911223344');
  expect(providerNumberToE164('5215512345678')).toBe('+525512345678');
  for (const bad of [undefined, null, '', '0911223344', '12 34', 'ET.123', 251911223344]) expect(providerNumberToE164(bad)).toBeNull();
});
