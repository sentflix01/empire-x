/**
 * What a customer filled in with a request (trip, job, farm), as one line for the seller's email, in their language.
 * English is the line the notifications use (describeTransport, describeJob, describeFarm); the Amharic here follows
 * the same fields in the same order. Words picked from a list are translated; what a person typed stays as typed.
 */
import type { EmailLanguage } from './emailText';
import { describeTransport, type Details } from './transport';
import { describeJob, type JobDetails } from './construction';
import { describeFarm } from './agriculture';

/** The Amharic for every value of the lists in lib/transport.ts, lib/construction.ts and lib/agriculture.ts. */
const WORDS: Record<string, string> = {
  // HOME_SIZES, VEHICLE_KINDS
  'Studio or 1 room': 'ስቱዲዮ ወይም 1 ክፍል', '2 rooms': '2 ክፍሎች', '3 rooms': '3 ክፍሎች', '4 or more rooms': '4 ወይም ከዚያ በላይ ክፍሎች', Office: 'ቢሮ', 'A few items': 'ጥቂት ዕቃዎች',
  Car: 'መኪና', 'SUV or pick-up': 'ኤስዩቪ ወይም ፒክአፕ', 'Minibus or van': 'ሚኒባስ ወይም ቫን', Truck: 'የጭነት መኪና', Motorcycle: 'ሞተር ብስክሌት', Bajaj: 'ባጃጅ',
  // PLAN_STATUSES, PLACE_KINDS, SOLAR_LOADS, ROOF_KINDS, GUARD_SITES, GUARD_SHIFTS
  'No drawings yet': 'ገና ፕላን የለም', 'Drawings ready': 'ፕላኑ ዝግጁ ነው', 'Drawings and building permit': 'ፕላን እና የግንባታ ፈቃድ አለ',
  Home: 'ቤት', Shop: 'ሱቅ', Other: 'ሌላ',
  'Lights and phones': 'መብራት እና ስልኮች', TV: 'ቲቪ', Fridge: 'ፍሪጅ', 'Water pump': 'የውሃ ፓምፕ', 'Office equipment': 'የቢሮ ዕቃዎች', 'Whole house': 'ሙሉ ቤቱ',
  'Tin roof': 'የቆርቆሮ ጣሪያ', 'Concrete roof': 'የኮንክሪት ጣሪያ', 'On the ground': 'መሬት ላይ', 'Not sure': 'የጣሪያው ዓይነት አልተወሰነም',
  'Office or shop': 'ቢሮ ወይም ሱቅ', 'Construction site': 'የግንባታ ቦታ', Event: 'ዝግጅት',
  Day: 'ቀን', Night: 'ሌሊት', 'Day and night (24 h)': 'ቀን እና ሌሊት (24 ሰዓት)',
  // UNITS, EXPORT_UNITS, ANIMALS
  kg: 'ኪ.ግ', quintal: 'ኩንታል', tonne: 'ቶን', litre: 'ሊትር', tray: 'ትሪ', dozen: 'ደርዘን', piece: 'ፍሬ', head: 'ራስ', bag: 'ከረጢት', box: 'ሳጥን', bunch: 'እስር', crate: 'ክሬት', stem: 'ዘንግ', metre: 'ሜትር',
  'bag (60 kg)': 'ከረጢት (60 ኪ.ግ)', container: 'ኮንቴይነር',
  Cattle: 'ከብት', 'Sheep or goats': 'በግ ወይም ፍየል', Poultry: 'ዶሮ', Camels: 'ግመል', 'Horses or donkeys': 'ፈረስ ወይም አህያ', Bees: 'ንብ', Fish: 'ዓሣ', 'Dogs or cats': 'ውሻ ወይም ድመት',
};
/** A word from one of the lists in Amharic. */
export const amharicWord = (value: unknown): string => WORDS[String(value)] ?? String(value);
const number = (n: number) => n.toLocaleString('en-US', { maximumFractionDigits: 2 });

function transportAm(d: Details): string {
  const parts: unknown[] = [];
  for (const [from, to] of [[d.pickup, d.dropoff], [d.from_place, d.to_place]]) if (from && to) parts.push(`${String(from)} → ${String(to)}`);
  if (typeof d.passengers === 'number') parts.push(`${d.passengers} ተሳፋሪ${typeof d.bags === 'number' && d.bags > 0 ? `፣ ${d.bags} ሻንጣ` : ''}`);
  if (d.flight) parts.push(`በረራ ${String(d.flight)}`);
  if (d.vehicle_type || d.plate) parts.push([d.vehicle_type && amharicWord(d.vehicle_type), d.plate].filter(Boolean).join(' '));
  if (typeof d.weight_kg === 'number') parts.push(`${d.weight_kg} ኪ.ግ`);
  if (d.size) parts.push(d.size);
  if (d.home_size) {
    parts.push(amharicWord(d.home_size));
    const floor = (n: unknown, lift: unknown) => (typeof n !== 'number' ? '' : n === 0 ? 'ምድር ቤት' : `${n}ኛ ፎቅ፣ ${lift ? 'ሊፍት አለው' : 'ሊፍት የለውም'}`);
    const [from, to] = [floor(d.floor_from, d.lift_from), floor(d.floor_to, d.lift_to)];
    if (from || to) parts.push(`${from || '?'} → ${to || '?'}`);
  }
  if (typeof d.with_driver === 'boolean') parts.push(d.with_driver ? 'ከሹፌር ጋር' : `ያለ ሹፌር${d.licence_confirmed ? '፣ መንጃ ፈቃድ እንዳላቸው ገልጸዋል' : ''}`);
  if (d.enquiry === 'viewing') parts.push('ለማየት ይፈልጋሉ');
  return parts.filter(Boolean).join(' · ');
}

function jobAm(d: JobDetails): string {
  const parts: unknown[] = [];
  const pair = (...values: unknown[]) => values.filter(Boolean).join('፣ ');
  if (d.area) parts.push(pair(d.area, d.landmark));
  if (d.site_area) parts.push(d.site_area);
  if (d.urgent) parts.push('አስቸኳይ');
  parts.push(pair(d.place_kind && amharicWord(d.place_kind), typeof d.rooms === 'number' && `${d.rooms} ክፍል`));
  parts.push(pair(typeof d.size_m2 === 'number' && `${number(d.size_m2)} ካሬ ሜትር`, typeof d.floors === 'number' && `${d.floors} ወለል`));
  if (d.plans) parts.push(amharicWord(d.plans));
  if (d.site_visit_date) parts.push(`የቦታ ጉብኝት ${String(d.site_visit_date)}`);
  if (Array.isArray(d.loads) && d.loads.length) parts.push(`ኃይል የሚያስፈልገው፦ ${d.loads.map(amharicWord).join('፣ ')}`);
  if (typeof d.monthly_bill === 'number') parts.push(`ወርሃዊ የኤሌክትሪክ ክፍያ ${number(d.monthly_bill)} ETB`);
  if (typeof d.backup_hours === 'number') parts.push(`የ${d.backup_hours} ሰዓት መጠባበቂያ`);
  if (d.roof) parts.push(amharicWord(d.roof));
  if (d.site_kind) parts.push(amharicWord(d.site_kind));
  if (typeof d.guards === 'number') parts.push(pair(`${d.guards} የጥበቃ ሠራተኛ`, d.shifts && amharicWord(d.shifts)));
  if (typeof d.with_operator === 'boolean') parts.push(d.with_operator ? 'ከኦፕሬተር ጋር' : 'ያለ ኦፕሬተር');
  if (d.deliver_to_site) parts.push(`የሚደርስበት ቦታ፦ ${String(d.site_location)}`);
  if (d.unit) parts.push(`${d.enquiry === 'visit' ? 'የቦታ ጉብኝት' : 'ጥያቄ'}፦ ${String(d.unit)}`);
  if (d.job) parts.push(`«${String(d.job)}»`);
  return parts.filter(Boolean).join(' · ');
}

function farmAm(d: JobDetails): string {
  const parts: string[] = [];
  if (typeof d.amount === 'number' && typeof d.unit === 'string' && !d.destination_country) parts.push(`${number(d.amount)} ${amharicWord(d.unit)}`);
  if (d.repeat_every) parts.push(`${d.repeat_every === 'day' ? 'በየቀኑ' : 'በየሳምንቱ'} ለ${String(d.repeat_weeks)} ሳምንት (${String(d.deliveries)} ጊዜ)`);
  if (d.preorder_from) parts.push(`ቅድመ ትዕዛዝ፣ ከ${String(d.preorder_from)} ጀምሮ`);
  if (d.order_day) parts.push(`${d.order_method === 'delivery' ? 'የማድረሻ ቀን' : d.order_method === 'pickup' ? 'የመውሰጃ ቀን' : 'ቀን'} ${String(d.order_day)}`);
  if (d.animal) parts.push(`${String(d.animals_count)} × ${amharicWord(d.animal)}፦ ${String(d.problem)}`);
  if (d.crop && !d.animal) parts.push(String(d.crop));
  if (typeof d.hectares === 'number') parts.push(`${d.hectares} ሄክታር`);
  if (d.area) parts.push(`${String(d.area)}${d.landmark ? `፣ ${String(d.landmark)}` : ''}`);
  if (d.urgent) parts.push('አስቸኳይ');
  if (d.destination_country) {
    parts.push(`${d.lot ? `${String(d.lot)}፦ ` : ''}${String(d.amount)} ${amharicWord(d.unit)} ወደ ${String(d.destination_country)}${d.port ? ` (${String(d.port)})` : ''}${d.incoterm ? `፣ ${String(d.incoterm)}` : ''}`);
  }
  if (d.lot_request) parts.push(d.lot_request === 'sample' ? 'ናሙና' : 'የዋጋ ማቅረቢያ');
  return parts.join('፣ ');
}

export interface Filled { transport?: Details | null; job?: JobDetails | null; farm?: JobDetails | null }
/** The filled-in details, one entry for each part that has any. */
export function orderDetails(lang: EmailLanguage, { transport, job, farm }: Filled): string[] {
  return (lang === 'en'
    ? [describeTransport(transport), describeJob(job), describeFarm(farm)]
    : [transport ? transportAm(transport) : '', job ? jobAm(job) : '', farm ? farmAm(farm) : '']).filter(Boolean);
}

/** A budget range from the quote form ("Under 10,000 ETB") in Amharic. */
export const amharicBudget = (range: string): string =>
  range === 'Not sure yet' ? 'ገና አልተወሰነም' : range.replace(/^Under (.+)$/, 'ከ$1 በታች').replace(/^Over (.+)$/, 'ከ$1 በላይ');
