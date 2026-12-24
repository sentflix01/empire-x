
import { categoryStarterSample, type StarterFlags } from "@/lib/starterContent";
import { withSamplePhotos } from "@/lib/samplePhotoLibrary";
import { fitSample } from '@/lib/sampleLevels';
import { BUSINESS_TAXONOMY } from "@/lib/businessTaxonomy";

/** "Lounge & Café", "lounge caf" and "Lounge Caf" all give "loungecaf", the same as the page address slug. */
const typeKey = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, "");

/**
 * The type's own name, as the starter content and photo library list it (ninth review, 11 Dec 2026).
 * Studio gets the name from the page address ("coffee shop", "bakery pastry"), which loses case, "&" and accents.
 */
export function canonicalTypeName(templateName: string, category = ""): string {
  const key = typeKey(templateName);
  if (!key) return templateName;
  const ordered = [...BUSINESS_TAXONOMY].sort((a, b) => Number(b.name === category) - Number(a.name === category));
  for (const cat of ordered) for (const sub of cat.subcategories) for (const type of sub.types) if (typeKey(type) === key) return type;
  return templateName;
}

export type ShowroomSampleId = "starter" | "premium";

export interface ShowroomTemplateSample {
  id: ShowroomSampleId;
  name: string;
  desc: string;
  activeSections: string[];
  formData: Record<string, any>;
  /** Sections that suit this type but need a higher plan, so they are not on the page (lib/sampleLevels.ts). */
  higher: string[];
}

const titleCase = (value = "") =>
  value
    .replace(/-/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/\b\w/g, c => c.toUpperCase());

// Sample contact details are placeholders to show the layout. Publishing is
// blocked while any of them is still in place (findSamplePlaceholders), so a
// live site never shows a made-up phone number, email or address.
const baseContact = {
  location: "City, Country",
  phone: "+251 911 234 567",
  email: "hello@example.com",
  hours: "",
  whatsapp: "+251911234567",
  facebook: "https://facebook.com/",
  instagram: "https://instagram.com/",
  telegram: "https://t.me/",
};

const PLACEHOLDER_LABELS: Record<string, string> = {
  location: "Address", phone: "Phone", email: "Email", whatsapp: "WhatsApp",
  facebook: "Facebook", instagram: "Instagram", telegram: "Telegram",
};

/** Field names (for the owner) still holding a sample placeholder. Empty means ready to publish. */
export function findSamplePlaceholders(formData: Record<string, unknown>): string[] {
  return samplePlaceholderKeys(formData).map((key) => PLACEHOLDER_LABELS[key]);
}

/** The same fields by their form key, to open them in Studio. */
export function samplePlaceholderKeys(formData: Record<string, unknown>): string[] {
  const norm = (v: unknown) => String(v ?? "").trim().toLowerCase().replace(/\s+/g, "");
  return Object.keys(PLACEHOLDER_LABELS)
    .filter((key) => {
      const v = norm(formData[key]);
      return v !== "" && v === norm((baseContact as Record<string, string>)[key]);
    });
}

const sampleBase = (templateName: string) => {
  const name = titleCase(templateName) || "Business";
  return {
    title: name,
    subtitle: `Professional ${name.toLowerCase()} services built for trusted customers.`,
    cta: "Contact Us",
    heroBg: "#2563EB",
    heroBg2: "#7C3AED",
    aboutTitle: `About ${name}`,
    aboutDesc: `${name} helps customers get reliable products, clear service, and fast support through Nodbusiness.`,
    galleryTitle: "Gallery",
    galleryImages: [],
    itemsTitle: "Featured Offers",
    items: [
      { name: "Starter Offer", desc: "A simple entry package for new customers", price: "From 1,300 ETB", icon: "fa-box" },
      { name: "Best Value", desc: "Popular option with stronger value", price: "From 3,900 ETB", icon: "fa-star" },
      { name: "Premium Package", desc: "Complete support for serious buyers", price: "Get Quote", icon: "fa-gem" },
    ],
    servTitle: "Services",
    services: [
      { name: "Consultation", desc: "Understand customer needs and recommend the right solution", price: "Free", icon: "fa-comments" },
      { name: "Delivery", desc: "Fast local delivery and clear order updates", price: "From 400 ETB", icon: "fa-truck" },
      { name: "After-Sales Support", desc: "Help customers after purchase", price: "Included", icon: "fa-headset" },
    ],
    featTitle: "Why Choose Us",
    features: [
      { name: "Trusted Service", desc: "Clear communication and reliable delivery", icon: "fa-shield-halved" },
      { name: "Fast Response", desc: "Quick replies through phone, chat, and WhatsApp", icon: "fa-bolt" },
      { name: "Quality First", desc: "Products and services checked before delivery", icon: "fa-check" },
    ],
    pricingTitle: "Packages",
    plans: [
      { name: "Basic", price: "1,300 ETB", period: "", features: "Consultation, Basic support, Standard delivery" },
      { name: "Pro", price: "3,900 ETB", period: "", features: "Priority support, Custom option, Faster delivery" },
      { name: "Enterprise", price: "Get Quote", period: "", features: "Bulk order, Dedicated support, Custom terms" },
    ],
    statsTitle: "By the Numbers",
    stats: [
      { number: "500+", label: "Customers served" },
      { number: "24h", label: "Average response" },
      { number: "3", label: "Ways to reach us" },
    ],
    faqTitle: "Questions",
    faqs: [
      { question: "How do I order?", answer: "Contact us from this showroom or message us through Nodbusiness." },
      { question: "Do you deliver?", answer: "Yes, delivery options are available depending on location and order size." },
    ],
    ctaTitle: "Ready to Start?",
    ctaDesc: `Talk to ${name} today and get the right solution for your needs.`,
    ctaBtn: "Send Message",
    ctaBg: "#2563EB",
    ...baseContact,
  };
};

function categorySample(templateName: string, category: string, premium = false) {
  const name = titleCase(templateName);
  const cat = category || "";
  const base = sampleBase(name);

  if (name.toLowerCase().includes("import/export")) {
    return {
      ...base,
      title: premium ? "Global Trade Partner" : "Import Export Solutions",
      subtitle: premium ? "End-to-end sourcing, customs, logistics, and trade documentation." : "Reliable sourcing, shipping, customs support, and B2B trade.",
      cta: premium ? "Request Trade Consultation" : "Get Import Quote",
      aboutDesc: "We help businesses source products, manage supplier communication, prepare documents, and coordinate import/export logistics with clear updates.",
      itemsTitle: "Trade Services",
      items: [
        { name: "Product Sourcing", desc: "Find verified suppliers and compare offers", price: "From 5,200 ETB", icon: "fa-magnifying-glass" },
        { name: "Customs Support", desc: "Documentation and clearance guidance", price: "Get Quote", icon: "fa-file-contract" },
        { name: "Freight Coordination", desc: "Air, sea, and land shipment planning", price: "Get Quote", icon: "fa-ship" },
      ],
      services: [
        { name: "Supplier Verification", desc: "Check supplier reliability before payment", price: "From 9,000 ETB", icon: "fa-shield" },
        { name: "Bulk Order Management", desc: "Coordinate purchase, inspection, and dispatch", price: "Custom", icon: "fa-boxes-stacked" },
        { name: "Export Documentation", desc: "Invoice, packing list, certificate support", price: "Get Quote", icon: "fa-passport" },
      ],
      features: [
        { name: "Verified Partners", desc: "Work with checked suppliers and logistics contacts", icon: "fa-circle-check" },
        { name: "Clear Timelines", desc: "Track sourcing, payment, shipment, and clearance stages", icon: "fa-route" },
        { name: "Business Focused", desc: "Built for wholesalers, shops, and growing importers", icon: "fa-briefcase" },
      ],
    };
  }

  if (cat.includes("Business") || cat.includes("Commerce")) {
    return {
      ...base,
      subtitle: premium ? `Premium ${name.toLowerCase()} with ordering, delivery, and business support.` : `Trusted ${name.toLowerCase()} for local customers and businesses.`,
      itemsTitle: premium ? "Best Sellers" : "Products",
      items: [
        { name: `${name} Standard`, desc: "Reliable everyday option", price: "From 2,100 ETB", icon: "fa-box" },
        { name: `${name} Premium`, desc: "Higher quality package", price: "From 4,700 ETB", icon: "fa-star" },
        { name: "Bulk Order", desc: "For shops, offices, and resellers", price: "Get Quote", icon: "fa-boxes-stacked" },
      ],
    };
  }

  if (cat.includes("Food") || cat.includes("Beverage")) {
    return {
      ...base,
      cta: premium ? "Reserve a Table" : "Order Now",
      itemsTitle: premium ? "Signature Menu" : "Menu Highlights",
      items: [
        { name: "Signature Plate", desc: "Freshly prepared customer favorite", price: "From 650 ETB", icon: "fa-utensils" },
        { name: "Family Combo", desc: "Perfect for groups and delivery", price: "From 2,300 ETB", icon: "fa-plate-wheat" },
        { name: "Fresh Drink", desc: "Juice, coffee, or house special", price: "From 250 ETB", icon: "fa-mug-hot" },
      ],
    };
  }

  if (cat.includes("Health") || cat.includes("Medical")) {
    return {
      ...base,
      cta: "Book Appointment",
      itemsTitle: "Care Options",
      services: [
        { name: "Consultation", desc: "Professional assessment and advice", price: "From 1,300 ETB", icon: "fa-stethoscope" },
        { name: "Follow-up Care", desc: "Continued support after first visit", price: "From 800 ETB", icon: "fa-calendar-check" },
        { name: "Health Package", desc: "Bundled service for better outcomes", price: "Get Quote", icon: "fa-heart-pulse" },
      ],
    };
  }

  if (cat.includes("Transport") || cat.includes("Logistics")) {
    return {
      ...base,
      // Not every Transport business delivers (Transport & Logistics audit F-001); used only with transport_starter_content off.
      cta: "Get a price",
      services: [
        { name: "Standard Service", desc: "Reliable scheduled transport", price: "From 400 ETB", icon: "fa-truck" },
        { name: "Express Service", desc: "Priority handling and fast delivery", price: "From 900 ETB", icon: "fa-bolt" },
        { name: "Business Contract", desc: "Recurring logistics for companies", price: "Get Quote", icon: "fa-handshake" },
      ],
    };
  }

  if (cat.includes("Education")) {
    return {
      ...base,
      cta: "Enroll Now",
      services: [
        { name: "Beginner Program", desc: "Start with strong foundations", price: "From 1,300 ETB", icon: "fa-book" },
        { name: "Advanced Training", desc: "Practical skill development", price: "From 3,900 ETB", icon: "fa-graduation-cap" },
        { name: "Private Session", desc: "Personal coaching and support", price: "Get Quote", icon: "fa-user-graduate" },
      ],
    };
  }

  return base;
}

/**
 * Per-category starter content flags (lib/starterContent.ts): Business &
 * Commerce (commerce_starter_content) and Health & Medical (health_starter_content).
 */
export type SampleOptions = StarterFlags;

export function getShowroomTemplateSamples(name: string, category: string, options: SampleOptions = {}): ShowroomTemplateSample[] {
  const templateName = canonicalTypeName(name, category);
  const starter = categorySample(templateName, category, false);
  const premium = categorySample(templateName, category, true);
  const own = { starter: categoryStarterSample(templateName, category, false, starter, options), premium: categoryStarterSample(templateName, category, true, premium, options) };
  const commerce = own.starter || own.premium ? own : null;
  const onStarter = fitSample('freemium', commerce?.starter?.activeSections ?? ["hero", "items", "services", "features", "contact", "social"], commerce?.starter?.formData ?? starter);
  const onPremium = fitSample('premium', commerce?.premium?.activeSections ?? ["hero", "about", "items", "services", "pricing", "stats", "faq", "contact", "social"], commerce?.premium?.formData ?? premium);
  return [
    {
      id: "starter",
      name: "Starter sample",
      desc: "Clean practical layout with ready-to-edit content.",
      activeSections: onStarter.sections,
      higher: onStarter.higher,
      // Real example photos for the type (DECISIONS 2026-12-11): marked, credited, never published.
      formData: withSamplePhotos(templateName, onStarter.formData, onStarter.sections),
    },
    {
      id: "premium",
      name: "Premium sample",
      desc: "More complete business layout with packages, proof, and CTA.",
      activeSections: onPremium.sections,
      higher: onPremium.higher,
      formData: withSamplePhotos(templateName, onPremium.formData, onPremium.sections),
    },
  ];
}

export function getShowroomTemplateSample(templateName: string, category: string, sampleId: string, options: SampleOptions = {}): ShowroomTemplateSample {
  const samples = getShowroomTemplateSamples(templateName, category, options);
  return samples.find(sample => sample.id === sampleId) ?? samples[0];
}
