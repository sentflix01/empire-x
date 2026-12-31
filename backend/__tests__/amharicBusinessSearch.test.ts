import { amharicBusinessMatches } from '../lib/amharicBusinessSearch';
import { AMHARIC_MAIN_CATEGORIES, AMHARIC_TYPES } from '../lib/businessNamesAmharic';
import { MAIN_CATEGORIES } from '../lib/businessTaxonomy';

describe('Amharic business search', () => {
  it('has every type and main category', () => {
    expect(AMHARIC_TYPES).toHaveLength(300);
    expect(AMHARIC_MAIN_CATEGORIES.map(([english]) => english)).toEqual([...MAIN_CATEGORIES]);
  });

  it('finds the English names an Amharic search means', () => {
    expect(amharicBusinessMatches('ቡና ቤት').types).toEqual(['Coffee Shop']);
    expect(amharicBusinessMatches('ጥርስ').types).toEqual(['Dental Clinic', 'Cosmetic Dentistry']);
    expect(amharicBusinessMatches('ምግብ እና መጠጥ').categories).toEqual(['Food & Beverage']);
  });

  it('treats same-sounding letters as one', () => {
    expect(amharicBusinessMatches('የሰርግ አዳራሽ').types).toEqual(['Wedding Venue']);
    expect(amharicBusinessMatches('ጸጉር ሳሎን').types).toEqual(['Hair Salon']);
  });

  it.each(['coffee shop', 'እና', 'ቡ', '%', '።።', 'ቡና zq'])('adds nothing for %s', (search) => {
    expect(amharicBusinessMatches(search)).toEqual({ types: [], categories: [] });
  });
});
