import { describe, it, expect } from 'vitest';
import { businessSectionsToSave, finalBusinessSections } from '@/lib/businessSectionsOnSave';
import { getTemplateById } from '@/lib/businessTemplates';

// Owner, 16 Nov 2026: editing a business must keep its current sections, never reset them to samples.
describe('businessSectionsToSave', () => {
  const template = getTemplateById('shop', 'shop_grid')?.sections ?? [];
  const current = [{ type: 'hero', title: 'My real shop' }, { type: 'items', items: [{ name: 'Real dress', price: 'ETB 2,400' }] }];

  it('starts a new business from its template', () => {
    expect(template.length).toBeGreaterThan(0);
    expect(businessSectionsToSave({ isEdit: false, loaded: null, category: 'shop', template: 'shop_grid' })).toEqual(template);
  });

  it('keeps the current sections when an edit keeps the same template', () => {
    const loaded = { category: 'shop', template: 'shop_grid', sections: current };
    expect(businessSectionsToSave({ isEdit: true, loaded, category: 'shop', template: 'shop_grid' })).toBe(current);
  });

  it('starts again from the new template only when the owner picks another one', () => {
    const loaded = { category: 'shop', template: 'shop_grid', sections: current };
    const other = businessSectionsToSave({ isEdit: true, loaded, category: 'shop', template: 'shop_boutique' });
    expect(other).toEqual(getTemplateById('shop', 'shop_boutique')?.sections ?? []);
  });

  it('adds no samples to a business without sections when its template did not change', () => {
    const loaded = { category: 'shop', template: 'shop_grid', sections: [] };
    expect(businessSectionsToSave({ isEdit: true, loaded, category: 'shop', template: 'shop_grid' })).toEqual([]);
    expect(businessSectionsToSave({ isEdit: true, loaded: { ...loaded, template: '' }, category: 'shop', template: 'shop_grid' })).toEqual(template);
  });

  it('builds a layout from the business type for a new business', () => {
    const sections = businessSectionsToSave({ isEdit: false, loaded: null, category: 'health', template: 'layout:booking', businessType: 'Dental Clinic' });
    expect(sections[0]).toMatchObject({ type: 'hero', title: 'Dental Clinic' });
  });

  it('keeps the current sections when an edit changes only the business type', () => {
    const loaded = { category: 'health', template: 'layout:booking', sections: current };
    expect(businessSectionsToSave({ isEdit: true, loaded, category: 'health', template: 'layout:booking', businessType: 'Physiotherapy' })).toBe(current);
  });

  it('keeps the current sections when an edit changes the category but not the template', () => {
    const loaded = { category: 'course', template: 'course_mini', sections: current };
    expect(businessSectionsToSave({ isEdit: true, loaded, category: 'health', template: 'course_mini', businessType: 'Dental Clinic' })).toBe(current);
  });

  it("saves the owner's own sections untouched, and fills only a fresh template", () => {
    const biz = { business_name: 'Abebe Dental', business_contact_phone: '+251 911 000000' };
    const loaded = { category: 'shop', template: 'shop_grid', sections: current };
    expect(finalBusinessSections({ isEdit: true, loaded, category: 'shop', template: 'shop_grid' }, biz)).toBe(current);
    const fresh = finalBusinessSections({ isEdit: false, loaded: null, category: 'health', template: 'layout:booking', businessType: 'Dental Clinic' }, biz);
    expect(fresh[0]).toMatchObject({ type: 'hero', title: 'Abebe Dental' });
    expect(fresh.find((s) => s.type === 'contact')).toMatchObject({ phone: '+251 911 000000' });
  });
});
