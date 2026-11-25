/**
 * businessLayouts.ts
 *
 * Website layouts offered in the "Website Template" step of Business Create.
 * Instead of 300 hand-written templates, six layout archetypes are filled in
 * with the chosen business type's name. Each subcategory in
 * lib/businessTaxonomy.ts lists the layouts that fit it, best first.
 *
 * Wording must not state facts on the owner's behalf (delivery times, hours,
 * guarantees…): test/businessTemplateClaims.test.ts checks every layout.
 */
import type { TemplateSection } from '@/lib/businessTemplates';

export type LayoutId = 'full_site' | 'booking' | 'catalog' | 'landing' | 'menu' | 'courses';

/** Saved in business_template as `layout:<id>` so it never clashes with the older template ids. */
export const LAYOUT_PREFIX = 'layout:';

export interface BusinessLayout {
  id: LayoutId;
  name: string;
  desc: string;
  build: (type: string) => TemplateSection[];
}

const lower = (s: string) => s.toLowerCase();

export const BUSINESS_LAYOUTS: Record<LayoutId, BusinessLayout> = {
  full_site: {
    id: 'full_site',
    name: 'Complete Website',
    desc: 'Multi-section site: about, services, gallery, FAQ and contact',
    build: (type) => [
      { type: 'hero', title: type, subtitle: `Welcome to our ${lower(type)}`, cta: 'Learn More' },
      { type: 'about', title: 'About Us' },
      { type: 'services', title: 'What We Offer' },
      { type: 'gallery', title: 'Gallery' },
      { type: 'faq', title: 'Frequently Asked Questions' },
      { type: 'contact', title: 'Contact Us' },
    ],
  },
  booking: {
    id: 'booking',
    name: 'Appointments & Booking',
    desc: 'Services with prices, your team and a booking call-to-action',
    build: (type) => [
      { type: 'hero', title: type, subtitle: 'Book your visit with us', cta: 'Book Now' },
      { type: 'services', title: 'Our Services' },
      { type: 'team', title: 'Meet the Team' },
      { type: 'faq', title: 'Before You Book' },
      { type: 'contact', title: 'Book an Appointment' },
    ],
  },
  catalog: {
    id: 'catalog',
    name: 'Product Catalog',
    desc: 'Featured items and a full product grid for selling online',
    build: (type) => [
      { type: 'hero', title: type, subtitle: 'Browse our products', cta: 'Shop Now' },
      { type: 'featured_products', title: 'Featured' },
      { type: 'products', title: 'All Products' },
      { type: 'about', title: 'About Us' },
      { type: 'contact', title: 'Contact Us' },
    ],
  },
  landing: {
    id: 'landing',
    name: 'Simple Landing Page',
    desc: 'One short page focused on a single call-to-action',
    build: (type) => [
      { type: 'hero', title: type, subtitle: 'Get in touch today', cta: 'Contact Us' },
      { type: 'features', title: 'Why Choose Us', items: [{ title: 'Quality', desc: 'Describe what makes you stand out' }, { title: 'Experience', desc: 'Tell visitors about your team' }, { title: 'Service', desc: 'Explain how you help customers' }] },
      { type: 'contact', title: 'Contact Us' },
    ],
  },
  menu: {
    id: 'menu',
    name: 'Menu & Ordering',
    desc: 'Menu, photo gallery and opening hours for food businesses',
    build: (type) => [
      { type: 'hero', title: type, subtitle: 'See our menu', cta: 'View Menu' },
      { type: 'menu', title: 'Our Menu' },
      { type: 'gallery', title: 'Gallery' },
      { type: 'hours', title: 'Opening Hours' },
      { type: 'contact', title: 'Find Us' },
    ],
  },
  courses: {
    id: 'courses',
    name: 'Courses & Programs',
    desc: 'Course listings, instructors and enrollment questions',
    build: (type) => [
      { type: 'hero', title: type, subtitle: 'Explore our programs', cta: 'View Courses' },
      { type: 'courses', title: 'Our Courses' },
      { type: 'instructor', title: 'Our Instructors' },
      { type: 'faq', title: 'Enrollment Questions' },
      { type: 'contact', title: 'Enroll Now' },
    ],
  },
};

export function layoutTemplateId(id: LayoutId): string {
  return `${LAYOUT_PREFIX}${id}`;
}

export function parseLayoutTemplateId(template: string): LayoutId | null {
  if (!template.startsWith(LAYOUT_PREFIX)) return null;
  const id = template.slice(LAYOUT_PREFIX.length);
  return id in BUSINESS_LAYOUTS ? (id as LayoutId) : null;
}

/** Template-card shape (components/profile/TemplateCard.tsx) for a layout and type. */
export function layoutCard(id: LayoutId, type: string) {
  const layout = BUSINESS_LAYOUTS[id];
  return { id: layoutTemplateId(id), name: layout.name, desc: layout.desc, sections: layout.build(type || 'Our Business') };
}
