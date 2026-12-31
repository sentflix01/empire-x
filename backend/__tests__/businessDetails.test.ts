import { parseBusinessDetails } from '../lib/businessDetails';

const whatsapp = (typed: string) => parseBusinessDetails({ whatsapp: typed });

describe('WhatsApp number of a business', () => {
  // "911223344" was saved as +911223344: India's country code, so customers wrote to a stranger.
  it.each(['0911223344', '911223344', '0911 22 33 44', '251911223344', '+251 911 223 344', '+2510911223344', '00251911223344'])(
    'reads %s as an Ethiopian number', (typed) => {
      expect(whatsapp(typed)).toEqual({ values: { whatsapp: '+251911223344' }, errors: [] });
    });

  it('reads 07 and 7 numbers the same way', () => {
    expect(whatsapp('0711223344').values.whatsapp).toBe('+251711223344');
    expect(whatsapp('711223344').values.whatsapp).toBe('+251711223344');
  });

  it('keeps a number from another country', () => {
    expect(whatsapp('+91 98765 43210').values.whatsapp).toBe('+919876543210');
    expect(whatsapp('+1 202 555 0123').values.whatsapp).toBe('+12025550123');
  });

  it('refuses what is not a phone number', () => {
    expect(whatsapp('12345').errors).toHaveLength(1);
    expect(whatsapp('call me').errors).toHaveLength(1);
  });
});
