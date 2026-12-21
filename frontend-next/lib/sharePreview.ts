/**
 * lib/sharePreview.ts — Server-side link-preview metadata for shared pages.
 *
 * Reads /api/share-preview (public fields only, no view counting) so links to
 * a business site or product unfurl on other apps with the right name,
 * description and image. Falls back to the site defaults when the API is slow.
 * A page the API reports as not public (private business, unpublished or
 * hidden) is marked noindex so search engines drop it (decision §7).
 */
import type { Metadata } from 'next';

/** The API answered that this page is not public. */
const NOT_PUBLIC = Symbol('not-public');

type Rating = { average: number; count: number } | null;
type Preview = {
  title?: string | null; description?: string | null; image?: string | null;
  price?: number | null; currency?: string | null;
  in_stock?: boolean; category?: string | null; brand?: string | null; business_name?: string | null;
  rating?: Rating;
  // Place details (business and showroom previews), already limited by the
  // owner's public-contact choices on the server (audit F-008).
  business_type?: string | null; address?: string | null; telephone?: string | null;
  geo?: { latitude: number; longitude: number } | null;
  opening_hours?: Array<{ day: string; opens: string; closes: string }>;
  /** Business previews only: the logo and the published site's path (audit NB-323). */
  logo?: string | null; site_path?: string | null;
  /** Upcoming classes of a site with a classes section (Education audit F-007). */
  courses?: Array<{ name: string | null; description: string | null; starts_on: string; schedule: string | null; price: number; currency: string }>;
};

const API_BASE = (process.env.NEXT_PUBLIC_API_BASE_URL ?? 'http://localhost:3001').replace(/\/$/, '');

async function loadPreview(path: string): Promise<Preview | typeof NOT_PUBLIC | null> {
  try {
    const res = await fetch(`${API_BASE}/api/share-preview/${path}`, {
      signal: AbortSignal.timeout(3000),
      next: { revalidate: 300 },
    });
    if (res.status === 404) return NOT_PUBLIC;
    if (!res.ok) return null;
    return (await res.json()) as Preview;
  } catch {
    return null;
  }
}

function build(preview: Preview | typeof NOT_PUBLIC | null, pathname: string, fallbackTitle: string, extraDescription?: string): Metadata {
  if (preview === NOT_PUBLIC) return { title: fallbackTitle, robots: { index: false, follow: false } };
  if (!preview?.title) return { title: fallbackTitle };
  const description = [extraDescription, preview.description].filter(Boolean).join(' · ') || 'On Nodbusiness';
  const images = preview.image ? [preview.image] : undefined;
  return {
    title: preview.title,
    description,
    alternates: { canonical: pathname },
    openGraph: { title: preview.title, description, url: pathname, type: 'website', siteName: 'Nodbusiness', ...(images ? { images } : {}) },
    twitter: { card: images ? 'summary_large_image' : 'summary', title: preview.title, description, ...(images ? { images } : {}) },
  };
}

export async function showroomMetadata(slug: string): Promise<Metadata> {
  const preview = await loadPreview(`showroom/${encodeURIComponent(slug)}`);
  return build(preview, `/showroom/${encodeURIComponent(slug)}`, 'Business on Nodbusiness');
}

export async function productMetadata(id: string): Promise<Metadata> {
  const preview = await loadPreview(`product/${encodeURIComponent(id)}`);
  const price = preview && preview !== NOT_PUBLIC && preview.price != null ? `${preview.price.toLocaleString('en-US')} ${preview.currency ?? 'ETB'}` : undefined;
  return build(preview, `/products/${encodeURIComponent(id)}`, 'Product on Nodbusiness', price);
}

// ── Structured data (schema.org JSON-LD) ──────────────────────────────────────
// Lets search engines show the name, price, stock and rating in results. Built
// only from the same public preview (a page the API reports as not public gets
// none). fetch() with the same URL and revalidate is deduplicated by Next.js,
// so generateMetadata and the page share one request.

const SITE_URL = (process.env.NEXT_PUBLIC_APP_URL ?? 'https://nodbusiness.vercel.app').replace(/\/$/, '');

function aggregateRating(rating: Rating | undefined) {
  if (!rating || !(rating.count > 0) || !(rating.average > 0)) return undefined;
  return { '@type': 'AggregateRating', ratingValue: Number(rating.average.toFixed(1)), reviewCount: rating.count, bestRating: 5, worstRating: 1 };
}

export async function productJsonLd(id: string): Promise<Record<string, unknown> | null> {
  const preview = await loadPreview(`product/${encodeURIComponent(id)}`);
  if (!preview || preview === NOT_PUBLIC || !preview.title) return null;
  const url = `${SITE_URL}/products/${encodeURIComponent(id)}`;
  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: preview.title,
    url,
    ...(preview.description ? { description: preview.description } : {}),
    ...(preview.image ? { image: [preview.image] } : {}),
    ...(preview.category ? { category: preview.category } : {}),
    ...(preview.brand ? { brand: { '@type': 'Brand', name: preview.brand } } : {}),
    ...(preview.price != null ? {
      offers: {
        '@type': 'Offer',
        url,
        price: preview.price,
        priceCurrency: preview.currency ?? 'ETB',
        availability: preview.in_stock ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
      },
    } : {}),
    ...(aggregateRating(preview.rating) ? { aggregateRating: aggregateRating(preview.rating) } : {}),
  };
}

/**
 * schema.org type for each Business & Commerce (audit F-008), Health &
 * Medical (audit H-004), Beauty & Personal Care (audit F-006), Food &
 * Beverage (audit F-009), Hospitality & Tourism (audit F-007) and
 * Professional Services (audit 2026-12-05, F-007) and Education (audit
 * 2026-12-09, F-007) type. Types without a
 * closer schema.org match stay generic (schema.org has no funeral-home type,
 * so Funeral Services stays LocalBusiness); other categories keep
 * LocalBusiness until their own audit.
 */
export const SCHEMA_TYPE_FOR: Record<string, string> = {
  'Fashion & Clothing Store': 'ClothingStore', 'Jewelry Shop': 'JewelryStore', 'Cosmetics Store': 'HealthAndBeautyBusiness',
  'Baby & Maternity': 'Store', 'Thrift Store': 'Store', 'Luggage Store': 'Store', 'Textile & Fabric': 'Store',
  'Electronics & Appliances': 'ElectronicsStore', 'Furniture & Decor': 'FurnitureStore', 'Bookshop & Stationery': 'BookStore',
  'Toys & Children': 'ToyStore', 'Sports Equipment': 'SportingGoodsStore', 'Music Instruments': 'MusicStore', 'Pet Shop': 'PetStore',
  'Gift Shop': 'Store', 'Camera Rental': 'Store', 'Religious Products': 'Store',
  'Pharmacy & Drugstore': 'Pharmacy', 'Supermarket & Grocery': 'GroceryStore', 'Cleaning Supplies': 'Store', 'Gas Station': 'GasStation',
  'Auto Parts & Garage': 'AutoPartsStore', 'Hardware Store': 'HardwareStore', 'Car Care Products': 'Store', 'Chemical Supplies': 'Store',
  'Wholesale Supplier': 'WholesaleStore', 'Import/Export': 'LocalBusiness', 'Office Supplies': 'OfficeEquipmentStore',
  'Printing & Branding': 'LocalBusiness', 'Real Estate Agency': 'RealEstateAgent',
  // Health & Medical (audit 2026-11-28, H-004). MedicalOrganization subtypes where schema.org has one.
  'Medical Clinic': 'MedicalClinic', 'Dental Clinic': 'Dentist', 'Eye Care & Optical': 'Optician', 'Maternity Clinic': 'MedicalClinic',
  'Oncology Center': 'MedicalClinic', 'Dermatology': 'MedicalClinic', 'Pediatric Clinic': 'MedicalClinic', 'Fertility Clinic': 'MedicalClinic',
  'Sleep Clinic': 'MedicalClinic', 'Podiatry': 'MedicalClinic',
  'Mental Health': 'MedicalClinic', 'Physiotherapy': 'MedicalClinic', 'Speech Therapy': 'MedicalClinic', 'Occupational Therapy': 'MedicalClinic',
  'Chiropractic': 'MedicalClinic', 'Addiction Treatment': 'MedicalClinic',
  'Gym & Fitness': 'HealthClub', 'Spa & Wellness': 'DaySpa', 'Nutrition Coaching': 'LocalBusiness', 'Herbal Medicine': 'LocalBusiness',
  'Diagnostic Lab': 'DiagnosticLab', 'Lab Supplies': 'Store', 'Blood Bank': 'MedicalOrganization', 'Medical Waste': 'LocalBusiness',
  'Home Healthcare': 'MedicalBusiness', 'Ambulance Service': 'EmergencyService', 'Veterinary Clinic': 'VeterinaryCare',
  'Safety Training': 'EducationalOrganization', 'Medical Tourism': 'TravelAgency', 'Public Health': 'MedicalOrganization',
  // Beauty & Personal Care (audit 2026-11-28, F-006).
  'Hair Salon': 'HairSalon', "Men's Salon": 'HairSalon', "Men's Grooming": 'HealthAndBeautyBusiness', 'Barber Supply': 'Store',
  'Hair Extensions': 'BeautySalon', 'Wig Shop': 'Store',
  'Skin Care': 'BeautySalon', 'Nail Studio': 'NailSalon', 'Lash Extensions': 'BeautySalon', 'Permanent Makeup': 'BeautySalon',
  'Waxing Salon': 'BeautySalon', 'Henna Art': 'BeautySalon', 'Bridal Services': 'BeautySalon', 'Makeup Agency': 'HealthAndBeautyBusiness',
  'Tattoo Studio': 'TattooParlor',
  'Massage Therapy': 'DaySpa', 'Aromatherapy': 'DaySpa', 'Reflexology': 'HealthAndBeautyBusiness', 'Body Sculpting': 'HealthAndBeautyBusiness',
  'Weight Loss': 'HealthAndBeautyBusiness', 'Cosmetic Dentistry': 'Dentist',
  'Perfume Shop': 'Store', 'Natural Soap': 'Store', 'Herbal Beauty': 'Store', 'Beauty Box': 'Store', 'Beauty Equipment': 'Store',
  'Fitness Wear': 'ClothingStore',
  'Personal Stylist': 'ProfessionalService', 'Image Consultant': 'ProfessionalService', 'Beauty School': 'EducationalOrganization',
  // Food & Beverage (audit 2026-11-29, F-009).
  'Ethiopian Restaurant': 'Restaurant', 'Pizza & Italian': 'Restaurant', 'Chinese & Asian': 'Restaurant', 'Vegan Restaurant': 'Restaurant',
  'Coffee Shop': 'CafeOrCoffeeShop', 'Lounge & Café': 'CafeOrCoffeeShop', 'Food Truck': 'FoodEstablishment',
  'Juice Bar': 'FoodEstablishment', 'Smoothie Bar': 'FoodEstablishment', 'Ice Cream Shop': 'IceCreamShop', 'Bakery & Pastry': 'Bakery',
  'Craft Brewery': 'Brewery', 'Tej & Traditional': 'BarOrPub',
  'Catering Business': 'FoodEstablishment', 'Food Delivery': 'FoodEstablishment', 'Meal Prep Service': 'FoodEstablishment',
  'Canteen Service': 'FoodEstablishment', 'Street Food Aggregator': 'FoodEstablishment', 'Cooking Classes': 'EducationalOrganization',
  'Butcher Shop': 'Store', 'Fish Market': 'Store', 'Honey & Organic': 'GroceryStore', 'Spice Shop': 'Store', 'Snacks Brand': 'Store',
  'Beverage Distributor': 'WholesaleStore', 'Coffee Export': 'WholesaleStore', 'Oil Distributor': 'WholesaleStore', 'Bottled Water': 'Store',
  'Ice Supply': 'Store', 'Restaurant Supply': 'WholesaleStore',
  // Hospitality & Tourism (audit 2026-12-04, F-007).
  'Hotel & Guesthouse': 'Hotel', 'Resort & Spa': 'Resort', 'Eco-Lodge': 'LodgingBusiness', 'Bed & Breakfast': 'BedAndBreakfast',
  'Hostel': 'Hostel', 'Campground': 'Campground', 'Safari Lodge': 'LodgingBusiness', 'Desert Camp': 'Campground',
  'Wedding Venue': 'EventVenue', 'Hotel Restaurant': 'Restaurant',
  'Tour Operator': 'TravelAgency', 'Cultural Guide': 'TravelAgency', 'Historical Tour': 'TravelAgency', 'Coffee Tour': 'TravelAgency',
  'Photo Tour': 'TravelAgency', 'Bird Watching': 'TravelAgency', 'Pilgrimage Tour': 'TravelAgency',
  'Balloon Tour': 'TravelAgency', 'Horse Riding': 'SportsActivityLocation', 'Bike Tour': 'TravelAgency', 'Lake Cruise': 'TravelAgency',
  'Rafting': 'SportsActivityLocation', 'Helicopter Tour': 'TravelAgency', 'Mountain Climb': 'TravelAgency',
  'Tourist Info': 'TouristInformationCenter', 'Tourist Car Rental': 'AutoRental', 'Travel Insurance': 'InsuranceAgency',
  'Visa Service': 'TravelAgency', 'Airport Greet': 'TravelAgency', 'Souvenir Shop': 'Store',
  // Professional Services (audit 2026-12-05, F-007).
  'Law Firm': 'LegalService', 'IP Lawyer': 'Attorney', 'Patent Agent': 'LegalService', 'Immigration': 'LegalService',
  'Notary Public': 'Notary', 'Business Registration': 'ProfessionalService',
  'Accounting & Tax': 'AccountingService', 'Financial Advisor': 'FinancialService', 'Insurance': 'InsuranceAgency',
  'Real Estate Appraisal': 'ProfessionalService', 'Quantity Surveyor': 'ProfessionalService',
  'Marketing Agency': 'ProfessionalService', 'Printing & Design': 'ProfessionalService', 'Graphic Design': 'ProfessionalService',
  'Web Development': 'ProfessionalService', 'Voice Over': 'ProfessionalService', 'Translation': 'ProfessionalService',
  'Architecture Firm': 'ProfessionalService', 'Engineering': 'ProfessionalService', 'Environmental': 'ProfessionalService',
  'Security Consulting': 'ProfessionalService', 'IT Support': 'ProfessionalService',
  'HR & Recruitment': 'EmploymentAgency', 'Virtual Assistant': 'ProfessionalService', 'Call Center': 'ProfessionalService',
  'Mailing Service': 'ProfessionalService', 'Data Entry': 'ProfessionalService',
  'Event Management': 'ProfessionalService', 'Wedding Planner': 'ProfessionalService', 'Funeral Services': 'LocalBusiness',
  // Education (audit 2026-12-09, F-007). Preschool and School where schema.org has them; shops are stores.
  'Kindergarten': 'Preschool', 'Special Needs': 'School', 'Religious School': 'School', 'Adult Literacy': 'EducationalOrganization',
  'Summer Camp': 'EducationalOrganization',
  'Exam Prep': 'EducationalOrganization', 'Test Prep Center': 'EducationalOrganization', 'Language School': 'EducationalOrganization',
  'Online Learning': 'EducationalOrganization', 'Study Abroad': 'ProfessionalService', 'Scholarship Info': 'ProfessionalService',
  'Driving School': 'DrivingSchool', 'Vocational Training': 'EducationalOrganization', 'Nursing School': 'CollegeOrUniversity',
  'Aviation Training': 'EducationalOrganization', 'Hospitality Training': 'EducationalOrganization', 'Computer Training': 'EducationalOrganization',
  'Teacher Training': 'EducationalOrganization', 'Agri Training': 'EducationalOrganization', 'Culinary School': 'EducationalOrganization',
  'Music School': 'EducationalOrganization', 'Art School': 'EducationalOrganization', 'Sports Academy': 'SportsActivityLocation',
  'Photography Class': 'EducationalOrganization', 'STEM Robotics': 'EducationalOrganization',
  'Entrepreneurship': 'EducationalOrganization', 'Public Speaking': 'EducationalOrganization', 'Parenting Workshop': 'EducationalOrganization',
  'School Supply': 'Store', 'Educational Toys': 'ToyStore',
  // Transport & Logistics (audit 2026-12-09, F-008). AutomotiveBusiness subtypes and stores where schema.org has them;
  // rides and carriers have no business subtype (TaxiService is a Service), so they say LocalBusiness on purpose.
  'Taxi Service': 'LocalBusiness', 'Bajaj Service': 'LocalBusiness', 'School Bus': 'LocalBusiness', 'Airport Shuttle': 'LocalBusiness',
  'Tour Charter': 'LocalBusiness', 'Car Rental': 'AutoRental', 'Travel Agency': 'TravelAgency',
  'Courier Service': 'LocalBusiness', 'Courier Franchise': 'LocalBusiness', 'Moving Service': 'MovingCompany', 'Air Cargo': 'LocalBusiness',
  'Boat Transport': 'LocalBusiness', 'Fuel Transport': 'LocalBusiness', 'Livestock Transport': 'LocalBusiness',
  'Refrigerated Transport': 'LocalBusiness', 'Port Handling': 'LocalBusiness', 'Container Sales': 'Store',
  'Vehicle Import': 'AutoDealer', 'Vehicle Leasing': 'AutoRental', 'Bicycle Shop': 'BikeStore',
  'Auto Body Repair': 'AutoBodyShop', 'Tire Shop': 'TireShop', 'Car Wash': 'AutoWash', 'Motorcycle Parts': 'AutoPartsStore',
  'Car Battery': 'AutoPartsStore', 'Auto Glass': 'AutoRepair',
  'License Assistance': 'ProfessionalService', 'Roadside Help': 'AutomotiveBusiness', 'Vehicle Tracking': 'AutomotiveBusiness', 'Truck Stop': 'LocalBusiness',
  // Construction & Trade (audit 2026-12-10, F-011). HomeAndConstructionBusiness subtypes where schema.org has them;
  // shops are stores; design and inspection are professional services; the rest say LocalBusiness on purpose.
  'Construction Company': 'GeneralContractor', 'Real Estate Developer': 'RealEstateAgent', 'Roofing Contractor': 'RoofingContractor',
  'Prefab Buildings': 'HomeAndConstructionBusiness', 'Pool Construction': 'HomeAndConstructionBusiness', 'Demolition': 'HomeAndConstructionBusiness',
  'Scaffolding': 'HomeAndConstructionBusiness', 'Concrete Cutting': 'HomeAndConstructionBusiness',
  'Architect & Interior': 'ProfessionalService', 'Surveying': 'ProfessionalService', 'Building Inspection': 'ProfessionalService',
  'Plumbing & Electrical': 'Plumber', 'Glass & Aluminum': 'HomeAndConstructionBusiness', 'Tile & Flooring': 'HomeGoodsStore',
  'Flooring Install': 'HomeAndConstructionBusiness', 'Metal Fabrication': 'HomeAndConstructionBusiness', 'Insulation': 'HomeAndConstructionBusiness',
  'Waterproofing': 'HomeAndConstructionBusiness', 'Paint Shop': 'HardwareStore', 'Landscaping': 'HomeAndConstructionBusiness',
  'Solar Energy': 'HomeAndConstructionBusiness', 'Generator Supply': 'Store', 'Elevator Services': 'HomeAndConstructionBusiness',
  'Heavy Equipment': 'LocalBusiness', 'Event Equipment': 'LocalBusiness', 'Fire Safety': 'Store',
  'Cleaning Services': 'LocalBusiness', 'Security Services': 'LocalBusiness', 'Water & Sanitation': 'Plumber', 'Waste Management': 'LocalBusiness',
  // Agriculture & Farming (audit 2026-12-10). schema.org has no farm type: farms and exporters say LocalBusiness
  // on purpose; vets are VeterinaryCare; input and medicine shops are stores; advisers and labs are professional services.
  'Farm Producer': 'LocalBusiness', 'Coffee Farm': 'LocalBusiness', 'Flower Export': 'LocalBusiness', 'Spice Farm': 'LocalBusiness',
  'Fruit Orchard': 'LocalBusiness', 'Vegetable Farm': 'LocalBusiness', 'Teff Farming': 'LocalBusiness', 'Oilseed Farming': 'LocalBusiness',
  'Cereal Farming': 'LocalBusiness', 'Horticulture': 'GardenStore',
  'Poultry Farm': 'LocalBusiness', 'Fish Farm': 'LocalBusiness', 'Goat & Sheep': 'LocalBusiness', 'Cattle Ranch': 'LocalBusiness',
  'Beekeeping': 'LocalBusiness', 'Dairy Processing': 'LocalBusiness', 'Veterinary Services': 'VeterinaryCare', 'Vet Pharmacy': 'Store',
  'Agri Supplies': 'Store', 'Farm Machinery': 'Store', 'Irrigation': 'Store', 'Seed Multiplication': 'Store', 'Agrochemical': 'Store', 'Feed Mill': 'Store',
  'Agro-Processing': 'LocalBusiness', 'Organic Certification': 'ProfessionalService', 'Soil Testing': 'ProfessionalService',
  'Farm Software': 'ProfessionalService', 'Cooperative': 'LocalBusiness', 'Extension Services': 'ProfessionalService',
};

/**
 * Course with a CourseInstance (its start date and days) and an Offer for
 * each upcoming class (Education audit F-007), provided by the business.
 */
export function courseJsonLd(courses: NonNullable<Preview['courses']>, provider: { name: string; url: string }): Array<Record<string, unknown>> {
  return courses.filter((c) => c.name).map((c) => ({
    '@type': 'Course',
    name: c.name,
    ...(c.description ? { description: c.description } : {}),
    provider: { '@type': 'Organization', name: provider.name, sameAs: provider.url },
    hasCourseInstance: { '@type': 'CourseInstance', courseMode: 'Onsite', startDate: c.starts_on, ...(c.schedule ? { courseSchedule: { '@type': 'Schedule', description: c.schedule } } : {}) },
    offers: { '@type': 'Offer', price: c.price, priceCurrency: c.currency || 'ETB', category: c.price > 0 ? 'Paid' : 'Free' },
  }));
}

/** LocalBusiness (or a subtype) with the public place details a visitor can already see. */
function localBusinessJsonLd(preview: Preview, url: string): Record<string, unknown> {
  const type = (preview.business_type && SCHEMA_TYPE_FOR[preview.business_type]) || 'LocalBusiness';
  const hours = (preview.opening_hours ?? []).map((h) => ({ '@type': 'OpeningHoursSpecification', dayOfWeek: `https://schema.org/${h.day}`, opens: h.opens, closes: h.closes }));
  return {
    '@context': 'https://schema.org',
    '@type': type,
    name: preview.business_name || preview.title,
    url,
    ...(preview.description ? { description: preview.description } : {}),
    ...(preview.image ? { image: preview.image } : {}),
    ...(preview.telephone ? { telephone: preview.telephone } : {}),
    ...(preview.address ? { address: { '@type': 'PostalAddress', streetAddress: preview.address } } : {}),
    ...(preview.geo ? { geo: { '@type': 'GeoCoordinates', latitude: preview.geo.latitude, longitude: preview.geo.longitude } } : {}),
    ...(hours.length ? { openingHoursSpecification: hours } : {}),
    ...(preview.business_type ? { additionalType: preview.business_type } : {}),
    ...(aggregateRating(preview.rating) ? { aggregateRating: aggregateRating(preview.rating) } : {}),
  };
}

export async function showroomJsonLd(slug: string): Promise<Record<string, unknown> | null> {
  const preview = await loadPreview(`showroom/${encodeURIComponent(slug)}`);
  if (!preview || preview === NOT_PUBLIC || !preview.title) return null;
  const url = `${SITE_URL}/showroom/${encodeURIComponent(slug)}`;
  const place = localBusinessJsonLd(preview, url);
  const courses = preview.courses?.length ? courseJsonLd(preview.courses, { name: String(place.name ?? ''), url }) : [];
  if (!courses.length) return place;
  // The place and its courses in one graph (Education audit F-007).
  const { '@context': context, ...org } = place;
  return { '@context': context, '@graph': [org, ...courses] };
}

/**
 * The public product record (same response the browser gets from
 * GET /api/products/:id as a guest), for server rendering. null when the
 * product is not public, the id is malformed, or the API is slow; the page
 * then loads it in the browser as before.
 */
export async function loadPublicProduct(id: string): Promise<Record<string, unknown> | null> {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) return null;
  try {
    // count_view=false: this render is not a visit (search engines and link
    // previews fetch it too); the browser's own request counts the view.
    const res = await fetch(`${API_BASE}/api/products/${encodeURIComponent(id)}?count_view=false`, {
      signal: AbortSignal.timeout(3000),
      next: { revalidate: 60 },
    });
    if (!res.ok) return null;
    const product = await res.json() as Record<string, unknown>;
    return product && typeof product === 'object' && String(product.id) === id ? product : null;
  } catch {
    return null;
  }
}

/**
 * The public showroom record (same response a guest's browser gets from
 * GET /api/showrooms/slug/:slug), for server rendering. null when the site is
 * not public or the API is slow; the page then loads it in the browser as before.
 */
export async function loadPublicShowroom(slug: string): Promise<Record<string, unknown> | null> {
  if (!slug || slug.length > 120) return null;
  try {
    // count_view=false: this render is not a visit; the browser's request counts it.
    const res = await fetch(`${API_BASE}/api/showrooms/slug/${encodeURIComponent(slug)}?count_view=false`, {
      signal: AbortSignal.timeout(3000),
      next: { revalidate: 60 },
    });
    if (!res.ok) return null;
    const showroom = await res.json() as Record<string, unknown>;
    return showroom && typeof showroom === 'object' && showroom.slug === slug ? showroom : null;
  } catch {
    return null;
  }
}

/**
 * /profile/:id — a person with a public business gets that business's title,
 * description and image. Anyone else (personal profiles are sign-in only, or a
 * private/unpaid business) is marked noindex so search engines do not index
 * a sign-in screen.
 */
export async function profileMetadata(userId: string): Promise<Metadata> {
  const preview = await loadPreview(`business/${encodeURIComponent(userId)}`);
  if (!preview || preview === NOT_PUBLIC || !preview.title) {
    return { title: 'Profile', robots: { index: false, follow: true } };
  }
  // The profile layout says noindex for signed-in pages; metadata merges
  // shallowly, so a public business page must say index itself (audit NB-323:
  // these pages are in the sitemap).
  return { ...build(preview, `/profile/${encodeURIComponent(userId)}`, 'Business on Nodbusiness', preview.category ?? undefined), robots: { index: true, follow: true } };
}

/** What a guest sees of a business on /profile/:ownerId, server-rendered (audit NB-323). */
export type PublicBusinessProfile = {
  name: string; description: string | null; image: string | null; logo: string | null;
  category: string | null; business_type: string | null; address: string | null; telephone: string | null;
  rating: { average: number; count: number } | null; site_path: string | null;
};

/**
 * The owner's public business for the guest view of their profile, or null
 * (no public business, or the API is slow). Shares the cached request that
 * the page's metadata makes. Contact details are limited by the owner's
 * public-contact choices on the server.
 */
export async function loadPublicBusinessProfile(userId: string): Promise<PublicBusinessProfile | null> {
  const preview = await loadPreview(`business/${encodeURIComponent(userId)}`);
  if (!preview || preview === NOT_PUBLIC || !preview.title) return null;
  const sitePath = typeof preview.site_path === 'string' && /^\/showrooms?\/[A-Za-z0-9-]+$/.test(preview.site_path) ? preview.site_path : null;
  return {
    name: preview.business_name || preview.title,
    description: preview.description ?? null,
    image: preview.image ?? null,
    logo: preview.logo ?? null,
    category: preview.category ?? null,
    business_type: preview.business_type ?? null,
    address: preview.address ?? null,
    telephone: preview.telephone ?? null,
    rating: preview.rating ?? null,
    site_path: sitePath,
  };
}

export async function profileBusinessJsonLd(userId: string): Promise<Record<string, unknown> | null> {
  const preview = await loadPreview(`business/${encodeURIComponent(userId)}`);
  if (!preview || preview === NOT_PUBLIC || !preview.title) return null;
  return localBusinessJsonLd(preview, `${SITE_URL}/profile/${encodeURIComponent(userId)}`);
}

/**
 * The first marketplace page a guest sees (same request as the browser's
 * GET /api/products?status=active&sort=-created_at&limit=24), for server
 * rendering. null when the API is slow or fails; the page then loads in the
 * browser as before.
 */
export async function loadPublicMarketplacePage(): Promise<{ products: Array<Record<string, unknown>>; next_cursor: string | null } | null> {
  try {
    const res = await fetch(`${API_BASE}/api/products?status=active&sort=-created_at&limit=24`, {
      signal: AbortSignal.timeout(3000),
      next: { revalidate: 60 },
    });
    if (!res.ok) return null;
    const data = await res.json() as unknown;
    const rows = Array.isArray(data) ? data : Array.isArray((data as { products?: unknown })?.products) ? (data as { products: unknown[] }).products : null;
    if (!rows) return null;
    const next = (data as { next_cursor?: unknown })?.next_cursor;
    return { products: rows as Array<Record<string, unknown>>, next_cursor: typeof next === 'string' ? next : null };
  } catch {
    return null;
  }
}
