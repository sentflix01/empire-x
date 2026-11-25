/**
 * Business type picker fields (decision 2026-11-25): the server accepts only
 * the 10 Studio categories, a slug subcategory and a short business type,
 * and its category list matches the frontend's.
 */
import fs from 'fs';
import path from 'path';
import { MAIN_CATEGORIES, businessTypeFieldError } from '../lib/businessTaxonomy';
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { FROM_LEGACY } = require('../db/migrate92');

describe('businessTypeFieldError', () => {
  it('accepts a full selection and trims the type', () => {
    const fields: Record<string, unknown> = { business_main_category: 'Health & Medical', business_subcategory: 'clinics-specialists', business_type: '  Dental Clinic ' };
    expect(businessTypeFieldError(fields)).toBeNull();
    expect(fields.business_type).toBe('Dental Clinic');
  });

  it('accepts a body without the fields, and stores empty values as NULL', () => {
    expect(businessTypeFieldError({ business_name: 'x' })).toBeNull();
    const fields: Record<string, unknown> = { business_main_category: '', business_subcategory: '', business_type: '' };
    expect(businessTypeFieldError(fields)).toBeNull();
    expect(fields).toEqual({ business_main_category: null, business_subcategory: null, business_type: null });
  });

  it('rejects an unknown category, a bad slug and a long or non-text type', () => {
    expect(businessTypeFieldError({ business_main_category: 'Space Mining' })).toMatch(/business_main_category/);
    expect(businessTypeFieldError({ business_main_category: 7 })).toMatch(/business_main_category/);
    expect(businessTypeFieldError({ business_subcategory: 'Bad Slug!' })).toMatch(/business_subcategory/);
    expect(businessTypeFieldError({ business_type: 'x'.repeat(101) })).toMatch(/business_type/);
    expect(businessTypeFieldError({ business_type: ['a'] })).toMatch(/business_type/);
  });
});

describe('category lists stay in sync', () => {
  it('matches the Showroom Studio categories in frontend-next/lib/builderSections.ts', () => {
    const src = fs.readFileSync(path.join(__dirname, '../../frontend-next/lib/builderSections.ts'), 'utf8');
    const block = src.slice(src.indexOf('export const BUILDER_CATEGORY_META'), src.indexOf('export const BUILDER_TEMPLATES'));
    const names = [...block.matchAll(/cat:\s*"([^"]+)"/g)].map((m) => m[1]);
    expect(names).toEqual([...MAIN_CATEGORIES]);
  });

  it('migrate92 maps every older category to a listed main category', () => {
    for (const main of Object.values(FROM_LEGACY)) expect(MAIN_CATEGORIES).toContain(main);
  });
});
