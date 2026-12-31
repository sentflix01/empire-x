/**
 * businessTaxonomy.ts
 *
 * Three-level business type picker used by Business Create:
 *   Category (the 10 Showroom Studio categories, BUILDER_CATEGORY_META)
 *     › Subcategory (4–6 groups per category)
 *       › Business type (the 30 Showroom Studio templates of that category)
 *
 * Every name in BUILDER_TEMPLATES appears exactly once here (enforced by
 * test/businessTaxonomy.test.ts), so the Business form and Showroom Studio
 * share one list. Decision: project-brain/DECISIONS.md, 2026-11-25.
 */
import { BUILDER_CATEGORY_META } from '@/lib/builderSections';
import type { LayoutId } from '@/lib/businessLayouts';
import { foldForSearch } from '@/lib/businessTypeName';

export interface BusinessSubcategory {
  /** Stable slug, unique within its category. */
  key: string;
  label: string;
  /** Extra search words (types are already searchable by name). */
  keywords: string[];
  /** Website layouts offered for this group, best fit first. */
  layouts: LayoutId[];
  /** Business type names, exactly as in BUILDER_TEMPLATES. */
  types: string[];
}

export interface BusinessMainCategory {
  /** Category name, exactly as in BUILDER_CATEGORY_META (also what is saved). */
  name: string;
  icon: string;
  color: string;
  desc: string;
  subcategories: BusinessSubcategory[];
}

const SUBCATEGORIES: Record<string, { desc: string; subcategories: BusinessSubcategory[] }> = {
  'Business & Commerce': {
    desc: 'Shops, stores, trade and property',
    subcategories: [
      { key: 'fashion-lifestyle', label: 'Fashion & Lifestyle', keywords: ['clothes', 'shoes', 'boutique', 'habesha kemis', 'makeup'], layouts: ['catalog', 'full_site', 'landing'],
        types: ['Fashion & Clothing Store', 'Jewelry Shop', 'Cosmetics Store', 'Baby & Maternity', 'Thrift Store', 'Luggage Store', 'Textile & Fabric'] },
      { key: 'home-tech-hobbies', label: 'Home, Tech & Hobbies', keywords: ['phone', 'computer', 'books', 'gifts', 'furniture'], layouts: ['catalog', 'full_site', 'landing'],
        types: ['Electronics & Appliances', 'Furniture & Decor', 'Bookshop & Stationery', 'Toys & Children', 'Sports Equipment', 'Music Instruments', 'Pet Shop', 'Gift Shop', 'Camera Rental', 'Religious Products'] },
      { key: 'daily-essentials', label: 'Daily Essentials', keywords: ['grocery', 'medicine', 'minimarket', 'fuel'], layouts: ['catalog', 'full_site', 'landing'],
        types: ['Pharmacy & Drugstore', 'Supermarket & Grocery', 'Cleaning Supplies', 'Gas Station'] },
      { key: 'auto-hardware', label: 'Auto & Hardware', keywords: ['spare parts', 'tools', 'garage', 'cement'], layouts: ['catalog', 'full_site', 'booking'],
        types: ['Auto Parts & Garage', 'Hardware Store', 'Car Care Products', 'Chemical Supplies'] },
      { key: 'trade-b2b-property', label: 'Trade, B2B & Property', keywords: ['wholesale', 'distributor', 'house', 'rent', 'land'], layouts: ['full_site', 'catalog', 'landing'],
        types: ['Wholesale Supplier', 'Import/Export', 'Office Supplies', 'Printing & Branding', 'Real Estate Agency'] },
    ],
  },
  'Health & Medical': {
    desc: 'Clinics, therapy, fitness and care',
    subcategories: [
      { key: 'clinics-specialists', label: 'Clinics & Specialists', keywords: ['doctor', 'hospital', 'dentist', 'optician'], layouts: ['booking', 'full_site', 'landing'],
        types: ['Medical Clinic', 'Dental Clinic', 'Eye Care & Optical', 'Maternity Clinic', 'Oncology Center', 'Dermatology', 'Pediatric Clinic', 'Fertility Clinic', 'Sleep Clinic', 'Podiatry'] },
      { key: 'therapy-mental-health', label: 'Therapy & Mental Health', keywords: ['counseling', 'psychologist', 'rehab', 'physio'], layouts: ['booking', 'full_site', 'landing'],
        types: ['Mental Health', 'Physiotherapy', 'Speech Therapy', 'Occupational Therapy', 'Chiropractic', 'Addiction Treatment'] },
      { key: 'fitness-wellness', label: 'Fitness & Wellness', keywords: ['gym', 'yoga', 'diet', 'traditional medicine'], layouts: ['booking', 'full_site', 'landing'],
        types: ['Gym & Fitness', 'Spa & Wellness', 'Nutrition Coaching', 'Herbal Medicine'] },
      { key: 'labs-supplies', label: 'Labs & Supplies', keywords: ['laboratory', 'test', 'medical equipment'], layouts: ['full_site', 'catalog', 'booking'],
        types: ['Diagnostic Lab', 'Lab Supplies', 'Blood Bank', 'Medical Waste'] },
      { key: 'care-support', label: 'Care & Support', keywords: ['nurse', 'home care', 'animal', 'vet', 'emergency'], layouts: ['booking', 'full_site', 'landing'],
        types: ['Home Healthcare', 'Ambulance Service', 'Veterinary Clinic', 'Safety Training', 'Medical Tourism', 'Public Health'] },
    ],
  },
  'Food & Beverage': {
    desc: 'Restaurants, cafés, food shops and supply',
    subcategories: [
      { key: 'restaurants-cafes', label: 'Restaurants & Cafés', keywords: ['restaurant', 'cafe', 'injera', 'kitfo', 'buna', 'burger'], layouts: ['menu', 'full_site', 'landing'],
        types: ['Ethiopian Restaurant', 'Pizza & Italian', 'Chinese & Asian', 'Vegan Restaurant', 'Coffee Shop', 'Lounge & Café', 'Food Truck'] },
      { key: 'drinks-desserts', label: 'Drinks & Desserts', keywords: ['cake', 'bread', 'juice', 'beer', 'tej bet'], layouts: ['menu', 'catalog', 'landing'],
        types: ['Juice Bar', 'Smoothie Bar', 'Ice Cream Shop', 'Bakery & Pastry', 'Craft Brewery', 'Tej & Traditional'] },
      { key: 'catering-delivery-classes', label: 'Catering, Delivery & Classes', keywords: ['wedding food', 'lunch box', 'takeaway', 'cooking'], layouts: ['booking', 'menu', 'full_site'],
        types: ['Catering Business', 'Food Delivery', 'Meal Prep Service', 'Canteen Service', 'Street Food Aggregator', 'Cooking Classes'] },
      { key: 'food-shops', label: 'Food Shops', keywords: ['meat', 'fish', 'honey', 'berbere', 'organic'], layouts: ['catalog', 'full_site', 'landing'],
        types: ['Butcher Shop', 'Fish Market', 'Honey & Organic', 'Spice Shop', 'Snacks Brand'] },
      { key: 'wholesale-supply', label: 'Wholesale & Supply', keywords: ['distributor', 'export', 'water', 'cooking oil'], layouts: ['full_site', 'catalog', 'landing'],
        types: ['Beverage Distributor', 'Coffee Export', 'Oil Distributor', 'Bottled Water', 'Ice Supply', 'Restaurant Supply'] },
    ],
  },
  'Construction & Trade': {
    desc: 'Builders, trades, energy and property services',
    subcategories: [
      { key: 'builders-contractors', label: 'Builders & Contractors', keywords: ['building', 'contractor', 'house construction'], layouts: ['full_site', 'landing', 'booking'],
        types: ['Construction Company', 'Real Estate Developer', 'Roofing Contractor', 'Prefab Buildings', 'Pool Construction', 'Demolition', 'Scaffolding', 'Concrete Cutting'] },
      { key: 'design-inspection', label: 'Design & Inspection', keywords: ['architect', 'interior design', 'survey'], layouts: ['full_site', 'landing', 'booking'],
        types: ['Architect & Interior', 'Surveying', 'Building Inspection'] },
      { key: 'specialist-trades', label: 'Specialist Trades', keywords: ['plumber', 'electrician', 'tiles', 'painter', 'garden'], layouts: ['booking', 'full_site', 'landing'],
        types: ['Plumbing & Electrical', 'Glass & Aluminum', 'Tile & Flooring', 'Flooring Install', 'Metal Fabrication', 'Insulation', 'Waterproofing', 'Paint Shop', 'Landscaping'] },
      { key: 'energy-equipment-safety', label: 'Energy, Equipment & Safety', keywords: ['solar panel', 'generator', 'machinery', 'fire extinguisher'], layouts: ['full_site', 'catalog', 'landing'],
        types: ['Solar Energy', 'Generator Supply', 'Elevator Services', 'Heavy Equipment', 'Event Equipment', 'Fire Safety'] },
      { key: 'property-services', label: 'Property Services', keywords: ['cleaner', 'guard', 'water', 'garbage'], layouts: ['booking', 'full_site', 'landing'],
        types: ['Cleaning Services', 'Security Services', 'Water & Sanitation', 'Waste Management'] },
    ],
  },
  'Transport & Logistics': {
    desc: 'Passengers, cargo, vehicles and repair',
    subcategories: [
      { key: 'passenger-transport', label: 'Passenger Transport', keywords: ['ride', 'bus', 'minibus', 'tuk tuk', 'travel'], layouts: ['booking', 'full_site', 'landing'],
        types: ['Taxi Service', 'Bajaj Service', 'School Bus', 'Airport Shuttle', 'Tour Charter', 'Car Rental', 'Travel Agency'] },
      { key: 'cargo-delivery', label: 'Cargo & Delivery', keywords: ['shipping', 'freight', 'truck', 'delivery'], layouts: ['full_site', 'booking', 'landing'],
        types: ['Courier Service', 'Courier Franchise', 'Moving Service', 'Air Cargo', 'Boat Transport', 'Fuel Transport', 'Livestock Transport', 'Refrigerated Transport', 'Port Handling', 'Container Sales'] },
      { key: 'vehicle-sales-leasing', label: 'Vehicle Sales & Leasing', keywords: ['car sale', 'car import', 'bike'], layouts: ['catalog', 'full_site', 'landing'],
        types: ['Vehicle Import', 'Vehicle Leasing', 'Bicycle Shop'] },
      { key: 'repair-parts', label: 'Repair & Parts', keywords: ['mechanic', 'garage', 'tyre', 'car wash'], layouts: ['booking', 'catalog', 'full_site'],
        types: ['Auto Body Repair', 'Tire Shop', 'Car Wash', 'Motorcycle Parts', 'Car Battery', 'Auto Glass'] },
      { key: 'driver-road-services', label: 'Driver & Road Services', keywords: ['driving license', 'towing', 'gps'], layouts: ['full_site', 'booking', 'landing'],
        types: ['License Assistance', 'Roadside Help', 'Vehicle Tracking', 'Truck Stop'] },
    ],
  },
  'Education': {
    desc: 'Schools, tutoring, training and courses',
    subcategories: [
      { key: 'schools-programs', label: 'Schools & Programs', keywords: ['school', 'kg', 'nursery', 'camp'], layouts: ['full_site', 'courses', 'landing'],
        types: ['Kindergarten', 'Special Needs', 'Religious School', 'Adult Literacy', 'Summer Camp'] },
      { key: 'tutoring-exams', label: 'Tutoring & Exams', keywords: ['tutor', 'matric', 'ielts', 'toefl', 'online course'], layouts: ['courses', 'booking', 'landing'],
        types: ['Exam Prep', 'Test Prep Center', 'Language School', 'Online Learning', 'Study Abroad', 'Scholarship Info'] },
      { key: 'vocational-professional', label: 'Vocational & Professional', keywords: ['tvet', 'college', 'certificate', 'driving'], layouts: ['courses', 'full_site', 'landing'],
        types: ['Driving School', 'Vocational Training', 'Nursing School', 'Aviation Training', 'Hospitality Training', 'Computer Training', 'Teacher Training', 'Agri Training', 'Culinary School'] },
      { key: 'arts-sports-stem', label: 'Arts, Sports & STEM', keywords: ['music', 'painting', 'football', 'coding', 'robotics'], layouts: ['courses', 'booking', 'full_site'],
        types: ['Music School', 'Art School', 'Sports Academy', 'Photography Class', 'STEM Robotics'] },
      { key: 'workshops-supplies', label: 'Workshops & Supplies', keywords: ['coaching', 'mentor', 'seminar', 'books'], layouts: ['booking', 'landing', 'catalog'],
        types: ['Entrepreneurship', 'Public Speaking', 'Parenting Workshop', 'School Supply', 'Educational Toys'] },
    ],
  },
  'Professional Services': {
    desc: 'Legal, finance, creative and business support',
    subcategories: [
      { key: 'legal-compliance', label: 'Legal & Compliance', keywords: ['lawyer', 'advocate', 'visa', 'trade license'], layouts: ['booking', 'full_site', 'landing'],
        types: ['Law Firm', 'IP Lawyer', 'Patent Agent', 'Immigration', 'Notary Public', 'Business Registration'] },
      { key: 'finance-insurance', label: 'Finance & Insurance', keywords: ['accountant', 'audit', 'tax', 'valuation'], layouts: ['booking', 'full_site', 'landing'],
        types: ['Accounting & Tax', 'Financial Advisor', 'Insurance', 'Real Estate Appraisal', 'Quantity Surveyor'] },
      { key: 'creative-marketing', label: 'Creative & Marketing', keywords: ['design', 'website', 'social media', 'branding', 'freelancer'], layouts: ['full_site', 'landing', 'booking'],
        types: ['Marketing Agency', 'Printing & Design', 'Graphic Design', 'Web Development', 'Voice Over', 'Translation'] },
      { key: 'engineering-it', label: 'Engineering & IT', keywords: ['consultant', 'software', 'network', 'it'], layouts: ['full_site', 'booking', 'landing'],
        types: ['Architecture Firm', 'Engineering', 'Environmental', 'Security Consulting', 'IT Support'] },
      { key: 'business-support', label: 'Business Support', keywords: ['recruitment', 'outsourcing', 'assistant'], layouts: ['full_site', 'booking', 'landing'],
        types: ['HR & Recruitment', 'Virtual Assistant', 'Call Center', 'Mailing Service', 'Data Entry'] },
      { key: 'events-life-services', label: 'Events & Life Services', keywords: ['wedding', 'party', 'event planner', 'funeral'], layouts: ['booking', 'full_site', 'landing'],
        types: ['Event Management', 'Wedding Planner', 'Funeral Services'] },
    ],
  },
  'Agriculture & Farming': {
    desc: 'Crops, livestock, inputs and agri services',
    subcategories: [
      { key: 'crops-plantations', label: 'Crops & Plantations', keywords: ['farm', 'coffee', 'flowers', 'teff', 'fruit'], layouts: ['full_site', 'catalog', 'landing'],
        types: ['Farm Producer', 'Coffee Farm', 'Flower Export', 'Spice Farm', 'Fruit Orchard', 'Vegetable Farm', 'Teff Farming', 'Oilseed Farming', 'Cereal Farming', 'Horticulture'] },
      { key: 'livestock-animal-health', label: 'Livestock & Animal Health', keywords: ['chicken', 'eggs', 'milk', 'cattle', 'honey', 'vet'], layouts: ['full_site', 'catalog', 'booking'],
        types: ['Poultry Farm', 'Fish Farm', 'Goat & Sheep', 'Cattle Ranch', 'Beekeeping', 'Dairy Processing', 'Veterinary Services', 'Vet Pharmacy'] },
      { key: 'inputs-equipment', label: 'Inputs & Equipment', keywords: ['fertilizer', 'seeds', 'tractor', 'animal feed'], layouts: ['catalog', 'full_site', 'landing'],
        types: ['Agri Supplies', 'Farm Machinery', 'Irrigation', 'Seed Multiplication', 'Agrochemical', 'Feed Mill'] },
      { key: 'processing-services', label: 'Processing & Services', keywords: ['processing', 'union', 'advisory', 'soil'], layouts: ['full_site', 'booking', 'landing'],
        types: ['Agro-Processing', 'Organic Certification', 'Soil Testing', 'Farm Software', 'Cooperative', 'Extension Services'] },
    ],
  },
  'Hospitality & Tourism': {
    desc: 'Stays, tours, adventures and travel services',
    subcategories: [
      { key: 'stays-venues', label: 'Stays & Venues', keywords: ['hotel', 'pension', 'lodge', 'guest house', 'hall'], layouts: ['booking', 'full_site', 'landing'],
        types: ['Hotel & Guesthouse', 'Resort & Spa', 'Eco-Lodge', 'Bed & Breakfast', 'Hostel', 'Campground', 'Safari Lodge', 'Desert Camp', 'Wedding Venue', 'Hotel Restaurant'] },
      { key: 'guided-cultural-tours', label: 'Guided & Cultural Tours', keywords: ['tour guide', 'lalibela', 'history', 'culture'], layouts: ['booking', 'full_site', 'landing'],
        types: ['Tour Operator', 'Cultural Guide', 'Historical Tour', 'Coffee Tour', 'Photo Tour', 'Bird Watching', 'Pilgrimage Tour'] },
      { key: 'adventure-outdoor', label: 'Adventure & Outdoor', keywords: ['hiking', 'trekking', 'simien', 'boat'], layouts: ['booking', 'landing', 'full_site'],
        types: ['Balloon Tour', 'Horse Riding', 'Bike Tour', 'Lake Cruise', 'Rafting', 'Helicopter Tour', 'Mountain Climb'] },
      { key: 'travel-services', label: 'Travel Services', keywords: ['visa', 'tourist', 'souvenir', 'airport'], layouts: ['full_site', 'booking', 'catalog'],
        types: ['Tourist Info', 'Tourist Car Rental', 'Travel Insurance', 'Visa Service', 'Airport Greet', 'Souvenir Shop'] },
    ],
  },
  'Beauty & Personal Care': {
    desc: 'Salons, skin care, wellness and beauty products',
    subcategories: [
      { key: 'hair-barber', label: 'Hair & Barber', keywords: ['salon', 'barbershop', 'braids', 'haircut'], layouts: ['booking', 'full_site', 'catalog'],
        types: ['Hair Salon', "Men's Salon", "Men's Grooming", 'Barber Supply', 'Hair Extensions', 'Wig Shop'] },
      { key: 'skin-nails-makeup', label: 'Skin, Nails & Makeup', keywords: ['makeup artist', 'manicure', 'lashes', 'bride'], layouts: ['booking', 'full_site', 'landing'],
        types: ['Skin Care', 'Nail Studio', 'Lash Extensions', 'Permanent Makeup', 'Waxing Salon', 'Henna Art', 'Bridal Services', 'Makeup Agency', 'Tattoo Studio'] },
      { key: 'body-wellness', label: 'Body & Wellness', keywords: ['massage', 'spa', 'slimming'], layouts: ['booking', 'full_site', 'landing'],
        types: ['Massage Therapy', 'Aromatherapy', 'Reflexology', 'Body Sculpting', 'Weight Loss', 'Cosmetic Dentistry'] },
      { key: 'beauty-products', label: 'Beauty Products', keywords: ['perfume', 'soap', 'cosmetics', 'shop'], layouts: ['catalog', 'full_site', 'landing'],
        types: ['Perfume Shop', 'Natural Soap', 'Herbal Beauty', 'Beauty Box', 'Beauty Equipment', 'Fitness Wear'] },
      { key: 'style-training', label: 'Style & Training', keywords: ['stylist', 'beauty course', 'image'], layouts: ['booking', 'courses', 'landing'],
        types: ['Personal Stylist', 'Image Consultant', 'Beauty School'] },
    ],
  },
};

export const BUSINESS_TAXONOMY: BusinessMainCategory[] = BUILDER_CATEGORY_META.map((m) => ({
  name: m.cat,
  icon: m.icon,
  color: m.color,
  desc: SUBCATEGORIES[m.cat]?.desc ?? '',
  subcategories: SUBCATEGORIES[m.cat]?.subcategories ?? [],
}));

export const MAIN_CATEGORY_NAMES: readonly string[] = BUSINESS_TAXONOMY.map((c) => c.name);

export function getMainCategory(name: string): BusinessMainCategory | undefined {
  return BUSINESS_TAXONOMY.find((c) => c.name === name);
}

export function getSubcategory(categoryName: string, key: string): BusinessSubcategory | undefined {
  return getMainCategory(categoryName)?.subcategories.find((s) => s.key === key);
}

/** The subcategory a business type belongs to, if it is a listed type. */
export function findSubcategoryForType(categoryName: string, type: string): BusinessSubcategory | undefined {
  return getMainCategory(categoryName)?.subcategories.find((s) => s.types.includes(type));
}

/** Layouts offered for a selection; a custom ("not listed") type gets the category's first group. */
export function layoutsFor(categoryName: string, subcategoryKey: string): LayoutId[] {
  const sub = getSubcategory(categoryName, subcategoryKey) ?? getMainCategory(categoryName)?.subcategories[0];
  return sub?.layouts ?? ['full_site', 'landing', 'booking'];
}

function scoreName(name: string, groupText: string, q: string, words: string[]): number {
  if (name === q) return 100;
  if (name.startsWith(q)) return 80;
  if (name.includes(q)) return 60;
  if (words.every((w) => name.includes(w))) return 50;
  if (groupText.includes(q)) return 30;
  return words.every((w) => name.includes(w) || groupText.includes(w)) ? 20 : 0;
}

export interface TypeSearchResult { category: string; subcategory: BusinessSubcategory; type: string; score: number }

/**
 * Types most owners mean when a search matches several equally well
 * ("coffee" → Coffee Shop before Coffee Export). Earlier in the list ranks
 * higher; anything not listed follows, alphabetically. Every name must be a
 * listed type (test/business/businessTaxonomy.test.tsx).
 */
export const POPULAR_TYPES: readonly string[] = [
  'Coffee Shop', 'Ethiopian Restaurant', 'Bakery & Pastry', 'Juice Bar', 'Catering Business', 'Food Delivery',
  'Fashion & Clothing Store', 'Supermarket & Grocery', 'Electronics & Appliances', 'Pharmacy & Drugstore', 'Cosmetics Store', 'Furniture & Decor',
  'Hair Salon', "Men's Salon", 'Nail Studio', 'Skin Care', 'Massage Therapy', 'Bridal Services',
  'Medical Clinic', 'Dental Clinic', 'Gym & Fitness', 'Physiotherapy', 'Veterinary Clinic', 'Eye Care & Optical',
  'Hotel & Guesthouse', 'Tour Operator', 'Travel Agency', 'Wedding Venue',
  'Kindergarten', 'Language School', 'Driving School', 'Computer Training', 'Exam Prep',
  'Car Rental', 'Taxi Service', 'Courier Service', 'Auto Body Repair', 'Car Wash',
  'Construction Company', 'Plumbing & Electrical', 'Cleaning Services', 'Solar Energy',
  'Law Firm', 'Accounting & Tax', 'Marketing Agency', 'Graphic Design', 'Web Development', 'Event Management', 'Wedding Planner',
  'Real Estate Agency', 'Farm Producer', 'Poultry Farm', 'Coffee Farm',
];
const POPULAR_RANK = new Map(POPULAR_TYPES.map((t, i) => [t, i]));
const popularity = (type: string) => POPULAR_RANK.get(type) ?? Number.MAX_SAFE_INTEGER;

function norm(s: string): string {
  // Latin and Amharic letters stay (U+1200–U+135A); punctuation, the Amharic ፣ included, becomes a space.
  return foldForSearch(s).normalize('NFKD').replace(/[^a-z0-9\u1200-\u135a& ]+/g, ' ').replace(/\s+/g, ' ').trim();
}

/**
 * Search every business type by its name, its group's name and keywords and
 * its category name. Best matches first; at most `limit` results. `names` adds
 * the names in the visitor's language; the English ones always match too.
 */
export interface LocalNames { type: (name: string) => string; group: (sub: BusinessSubcategory) => string; category: (name: string) => string }

export function searchBusinessTypes(query: string, limit = 8, names?: LocalNames): TypeSearchResult[] {
  const q = norm(query);
  if (q.length < 2) return [];
  const words = q.split(' ');
  const results: TypeSearchResult[] = [];
  for (const cat of BUSINESS_TAXONOMY) {
    for (const sub of cat.subcategories) {
      const groupText = norm([sub.label, ...sub.keywords, cat.name, ...(names ? [names.group(sub), names.category(cat.name)] : [])].join(' '));
      for (const type of sub.types) {
        const score = Math.max(...[type, ...(names ? [names.type(type)] : [])].map((n) => scoreName(norm(n), groupText, q, words)));
        if (score) results.push({ category: cat.name, subcategory: sub, type, score });
      }
    }
  }
  // When some type names match, keyword-only matches are noise ("coffee" should not list Cereal Farming).
  const named = results.some((r) => r.score >= 50) ? results.filter((r) => r.score >= 50) : results;
  return named
    .sort((a, b) => b.score - a.score || popularity(a.type) - popularity(b.type) || a.type.localeCompare(b.type))
    .slice(0, limit);
}

/**
 * Legacy business_category (lib/businessTemplates.ts BUSINESS_CATEGORIES)
 * saved with each business so existing screens (feed icons, profile labels,
 * the Business Profile editor) keep working.
 */
const LEGACY_CATEGORY: Record<string, string> = {
  'Business & Commerce': 'shop',
  'Health & Medical': 'health',
  'Food & Beverage': 'restaurant',
  'Construction & Trade': 'service',
  'Transport & Logistics': 'service',
  'Education': 'course',
  'Professional Services': 'service',
  'Agriculture & Farming': 'shop',
  'Hospitality & Tourism': 'event',
  'Beauty & Personal Care': 'service',
};

export function legacyCategoryFor(categoryName: string, type = ''): string {
  if (type === 'Real Estate Agency' || type === 'Real Estate Developer') return 'realestate';
  return LEGACY_CATEGORY[categoryName] ?? 'other';
}

/** Legacy business_category → main category, for a business saved before the taxonomy. */
const FROM_LEGACY: Record<string, string> = {
  shop: 'Business & Commerce',
  course: 'Education',
  service: 'Professional Services',
  restaurant: 'Food & Beverage',
  portfolio: 'Professional Services',
  event: 'Hospitality & Tourism',
  realestate: 'Business & Commerce',
  health: 'Health & Medical',
  other: 'Business & Commerce',
};

export function mainCategoryFromLegacy(value: string): string {
  if (MAIN_CATEGORY_NAMES.includes(value)) return value;
  return FROM_LEGACY[value] ?? '';
}
