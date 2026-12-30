/**
 * sampleCommonsPhotos.ts: sample photos from Wikimedia Commons, for items the
 * Unsplash library has no fitting photo for (owner, 14 Dec 2026; DECISIONS
 * 2026-12-14 "Wikimedia Commons sample photos", Proposed).
 *
 * Only photos whose licence allows commercial use and needs no more than a
 * credit are used: public domain, CC0, CC BY and CC BY-SA. Never NC or ND.
 * Each is credited in Studio with its author, licence and Commons page
 * (lib/samplePhotoCredit.ts). They are examples like the Unsplash photos: the
 * address carries the nb-sample=1 marker, so a site cannot be published while
 * one is still in place.
 *
 * Flickr photos found through Openverse (owner, 15 Dec 2026) follow the same
 * licence and credit rules: FLICKR_PHOTOS, hotlinked from live.staticflickr.com
 * at a size Flickr serves, credited with author, licence and Flickr page.
 *
 * Edited by note/2026-12-11-sample-photos/scripts/commons_add.mjs from
 * ../commons_photos.json; gen.mjs and add_items.mjs do not touch this file.
 */

export interface CommonsPhoto {
  /** The file's path under /wikipedia/commons/, e.g. "4/4d/Krar.jpg". */
  path: string;
  /** The original's width in px (a thumbnail can not be wider). */
  width: number;
  /** The author, as the file page names them (plain text). */
  author: string;
  /** Short licence name, e.g. "CC BY-SA 4.0" or "Public domain". */
  license: string;
  /** The licence's address (empty for public domain). */
  licenseUrl: string;
}

/** Commons photo id ("wm-<page id>") -> the photo. */
export const COMMONS_PHOTOS: Record<string, CommonsPhoto> = {
  "wm-12678132": { path: "3/32/Krar_Linden-Museum_F55878.jpg", width: 1939, author: "KarlHeinrich", license: "Public domain", licenseUrl: "" },
  "wm-129366629": { path: "5/5c/Ethiopian_crosses_in_the_National_Museum_in_Warsaw_%281%29.jpg", width: 3000, author: "Radosław Botev", license: "CC BY-SA 4.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0" },
  "wm-129468535": { path: "a/a3/Axum_Obleisks.jpg", width: 1551, author: "Mtomg", license: "CC BY-SA 4.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0" },
  "wm-162636651": { path: "b/b2/Carne_macinato.JPG", width: 3456, author: "Kagor", license: "CC BY-SA 3.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0/" },
  "wm-18497632": { path: "d/d4/Afar_Village.jpg", width: 5138, author: "Sebastian Morales", license: "CC BY-SA 3.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0" },
  "wm-28203032": { path: "e/eb/Bete_Giyorgis_02.jpg", width: 3327, author: "Bernard Gagnon", license: "CC BY-SA 3.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0" },
  "wm-29566489": { path: "0/06/Tef_in_Ethiopia_01.jpg", width: 3294, author: "Bernard Gagnon", license: "CC BY-SA 3.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0" },
  "wm-31161671": { path: "1/1c/Lalibela-Teff.jpg", width: 4320, author: "Ji-Elle", license: "CC BY-SA 3.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0" },
  "wm-35955252": { path: "c/ce/Beyaynetu.JPG", width: 2048, author: "Dawityirga", license: "CC BY-SA 4.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0" },
  "wm-36015849": { path: "4/49/Kitfo%2C_Ayib_and_Injera.jpg", width: 5184, author: "Lelaw Wondimu", license: "CC BY-SA 4.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0" },
  "wm-36023913": { path: "2/22/Ethiopian_Fasting_Food_-_%22Bayenatu%22.jpg", width: 4183, author: "Jforauer", license: "CC BY-SA 4.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0" },
  "wm-36101708": { path: "0/00/Berz_is_the_less-alcoholic_version_of_tej..jpg", width: 1294, author: "Insta sm gram", license: "CC BY-SA 4.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0" },
  "wm-36704000": { path: "0/07/Cleaning_the_stove.JPG", width: 2272, author: "Visio", license: "CC BY-SA 4.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0" },
  "wm-50723107": { path: "a/ac/Ethiopia_Hand_cross.jpg", width: 996, author: "Unknown author", license: "CC0", licenseUrl: "https://creativecommons.org/publicdomain/zero/1.0/deed.en" },
  "wm-54623743": { path: "6/61/Krar%2C_Ethiopia%2C_wood%2C_rawhide%2C_bowel_strings%2C_plant_fibers_-_Linden-Museum_-_Stuttgart%2C_Germany_-_DSC03900.jpg", width: 3648, author: "Daderot", license: "CC0", licenseUrl: "https://creativecommons.org/publicdomain/zero/1.0/deed.en" },
  "wm-58186909": { path: "8/83/Tej_%28Ethiopian_honey_wine%29_%2827241999346%29.jpg", width: 3000, author: "cotterillmike", license: "CC0", licenseUrl: "https://creativecommons.org/publicdomain/zero/1.0/deed.en" },
  "wm-61921049": { path: "f/fb/Bahir_Dar_%286821421459%29.jpg", width: 1280, author: "Martijn.Munneke from Netherlands", license: "CC BY 2.0", licenseUrl: "https://creativecommons.org/licenses/by/2.0" },
  "wm-61921085": { path: "d/d3/Het_Tanameer_%286821426341%29.jpg", width: 1280, author: "Martijn.Munneke from Netherlands", license: "CC BY 2.0", licenseUrl: "https://creativecommons.org/licenses/by/2.0" },
  "wm-62640427": { path: "b/bc/12_Volts_Battery_for_vehicles_and_UPS.jpg", width: 3456, author: "Zafar24", license: "CC BY-SA 4.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0" },
  "wm-76451202": { path: "5/56/TEFF_CLEANING_BY_LOCALS_AXUM_UNIVERSITY%2C_TIGRAY_%2C_ETHIOPIA.jpg", width: 2592, author: "Umar sheriff habibullah", license: "CC BY-SA 4.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0" },
  "wm-89756084": { path: "7/75/Aksum%2C_parco_delle_stele_settentrionali%2C_00%2C1.jpg", width: 4472, author: "Sailko", license: "CC BY 3.0", licenseUrl: "https://creativecommons.org/licenses/by/3.0" },
  "wm-89756094": { path: "c/cb/Aksum%2C_parco_delle_stele_settentrionali%2C_02.jpg", width: 5304, author: "Sailko", license: "CC BY 3.0", licenseUrl: "https://creativecommons.org/licenses/by/3.0" },
  "wm-89756127": { path: "a/ab/Aksum%2C_parco_delle_stele_settentrionali%2C_11.jpg", width: 5472, author: "Sailko", license: "CC BY 3.0", licenseUrl: "https://creativecommons.org/licenses/by/3.0" },
};

/** Business type -> item name -> Commons photo id. Fills only items the Unsplash library has no photo for. */
/** A Flickr photo (address parts from live.staticflickr.com/<server>/<id>_<secret>_<size>.jpg). */
export interface FlickrPhoto {
  server: string;
  id: string;
  secret: string;
  /** The owner's Flickr id or name, for the photo page flickr.com/photos/<owner>/<id>. */
  owner: string;
  /** The largest width served for the "b" size (at most 1024). */
  width: number;
  author: string;
  license: string;
  licenseUrl: string;
}

/** Flickr photo id ("fl-<photo id>") -> the photo. */
export const FLICKR_PHOTOS: Record<string, FlickrPhoto> = {
  "fl-14439857372": { server: "2935", id: "14439857372", secret: "7d90888ef2", owner: "102748040@N03", width: 1024, author: "Jnzl's Photos", license: "CC BY 2.0", licenseUrl: "https://creativecommons.org/licenses/by/2.0/" },
  "fl-15821863960": { server: "7525", id: "15821863960", secret: "efa619f680", owner: "71035721@N00", width: 1024, author: "Rick McCharles", license: "CC BY 2.0", licenseUrl: "https://creativecommons.org/licenses/by/2.0/" },
  "fl-2298993649": { server: "3254", id: "2298993649", secret: "45635192b3", owner: "55915190@N00", width: 1024, author: "FeatheredTar", license: "CC BY 2.0", licenseUrl: "https://creativecommons.org/licenses/by/2.0/" },
  "fl-24443679794": { server: "1445", id: "24443679794", secret: "b3c15e77bd", owner: "137169575@N04", width: 1024, author: "aqua.mech", license: "CC BY 2.0", licenseUrl: "https://creativecommons.org/licenses/by/2.0/" },
  "fl-27571522123": { server: "8722", id: "27571522123", secret: "15bff8c3cd", owner: "143601516@N03", width: 1024, author: "Visual Content", license: "CC BY 2.0", licenseUrl: "https://creativecommons.org/licenses/by/2.0/" },
  "fl-29095585453": { server: "8353", id: "29095585453", secret: "48db7df665", owner: "68716695@N06", width: 1024, author: "agilemktg1", license: "Public domain", licenseUrl: "https://creativecommons.org/publicdomain/mark/1.0/" },
  "fl-34652857855": { server: "4186", id: "34652857855", secret: "4899fc8b44", owner: "31013861@N00", width: 1024, author: "Sebastiaan ter Burg", license: "CC BY 2.0", licenseUrl: "https://creativecommons.org/licenses/by/2.0/" },
  "fl-3553224103": { server: "3414", id: "3553224103", secret: "dd6d885171", owner: "71401718@N00", width: 1024, author: "Wonderlane", license: "CC BY 2.0", licenseUrl: "https://creativecommons.org/licenses/by/2.0/" },
  "fl-3686052509": { server: "2592", id: "3686052509", secret: "cd4f967b32", owner: "12394349@N06", width: 1024, author: "Bryn Pinzgauer", license: "CC BY 2.0", licenseUrl: "https://creativecommons.org/licenses/by/2.0/" },
  "fl-3782076149": { server: "3582", id: "3782076149", secret: "0d9c56e3ac", owner: "8070429@N06", width: 1024, author: "ollesvensson", license: "CC BY 2.0", licenseUrl: "https://creativecommons.org/licenses/by/2.0/" },
  "fl-49370077208": { server: "65535", id: "49370077208", secret: "f1ca174099", owner: "186095195@N02", width: 1024, author: "chocolatedazzles", license: "CC BY 2.0", licenseUrl: "https://creativecommons.org/licenses/by/2.0/" },
  "fl-49748946426": { server: "65535", id: "49748946426", secret: "e5c02beea2", owner: "187809852@N05", width: 1024, author: "laxmanrao1925", license: "Public domain", licenseUrl: "https://creativecommons.org/publicdomain/mark/1.0/" },
  "fl-557120644": { server: "1052", id: "557120644", secret: "ae851368f9", owner: "8327374@N02", width: 1024, author: "Tips For Travellers", license: "CC BY 2.0", licenseUrl: "https://creativecommons.org/licenses/by/2.0/" },
  "fl-6099430948": { server: "6204", id: "6099430948", secret: "6f6f30a426", owner: "42438955@N05", width: 1024, author: "KOREA.NET - Official page of the Republic of Korea", license: "CC BY-SA 2.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/2.0/" },
  "fl-786584004": { server: "1059", id: "786584004", secret: "be4c5d74e0", owner: "11247388@N00", width: 1024, author: "sunshinecity", license: "CC BY 2.0", licenseUrl: "https://creativecommons.org/licenses/by/2.0/" },
};

/** Template type -> item name -> photo id ("wm-…" Commons or "fl-…" Flickr). */
export const COMMONS_ITEMS: Record<string, Record<string, string>> = {
  "Agrochemical": { "Herbicide, 1 L": "fl-24443679794" },
  "Bicycle Shop": { "Children’s bicycle": "fl-34652857855" },
  "Butcher Shop": { "Minced beef (1 kg)": "wm-162636651" },
  "Car Battery": { "Car battery 70 Ah": "wm-62640427" },
  "Chemical Supplies": { "Industrial detergent 20 L": "fl-49748946426" },
  "Cooking Classes": { "Ethiopian cooking class": "wm-36704000" },
  "Dermatology": { "Acne follow-up": "fl-786584004" },
  "Desert Camp": { "Hut with bedding": "wm-18497632" },
  "Ethiopian Restaurant": { "Beyaynetu": "wm-35955252", "Special kitfo": "wm-36015849" },
  "Flooring Install": { "Floor levelling": "fl-3686052509" },
  "Historical Tour": { "Northern circuit": "wm-89756127", "Private tour": "wm-89756094" },
  "Home Healthcare": { "Elderly care day": "fl-29095585453" },
  "Hotel Restaurant": { "Fasting platter": "wm-36023913" },
  "IP Lawyer": { "Copyright advice": "fl-27571522123" },
  "Image Consultant": { "Style guide": "fl-2298993649" },
  "Lake Cruise": { "Island monasteries trip": "wm-61921085" },
  "Livestock Transport": { "Small animals": "fl-3553224103" },
  "Mountain Climb": { "Private expedition": "fl-15821863960" },
  "Music Instruments": { "Keyboard 61 keys": "fl-49370077208", "Krar": "wm-54623743" },
  "Music School": { "Krar or masinko lessons": "wm-12678132" },
  "Oil Distributor": { "Bulk order": "fl-14439857372" },
  "Pilgrimage Tour": { "Axum pilgrimage": "wm-89756084", "Group pilgrimage": "wm-129468535" },
  "Real Estate Agency": { "Villa with garden, CMC": "fl-557120644" },
  "Religious Products": { "Wooden cross for the home": "wm-50723107" },
  "Security Consulting": { "Staff training": "fl-3782076149" },
  "Souvenir Shop": { "Wooden cross": "wm-129366629" },
  "Sports Academy": { "Taekwondo": "fl-6099430948" },
  "Teff Farming": { "Mixed teff (sergegna)": "wm-31161671", "Teff by the kg": "wm-76451202", "White teff (magna)": "wm-29566489" },
  "Tej & Traditional": { "Birz": "wm-36101708", "Tej (bottle)": "wm-58186909" },
  "Tour Operator": { "Lalibela day trip": "wm-28203032", "Private tour": "wm-61921049" },
};

/** The thumbnail widths Wikimedia serves (others are refused): the smallest one at least `width` is used. */
export const COMMONS_THUMB_WIDTHS = [330, 500, 960, 1280, 1920] as const;

const thumbWidth = (width: number) => COMMONS_THUMB_WIDTHS.find((w) => w >= width) ?? COMMONS_THUMB_WIDTHS[COMMONS_THUMB_WIDTHS.length - 1];

/** The hotlinked address of a Commons photo at about `width`, marked as a sample photo. */
export function commonsPhotoUrl(photo: CommonsPhoto, width: number): string {
  const w = thumbWidth(width);
  const file = photo.path.split('/').pop()!;
  if (w >= photo.width) return `https://upload.wikimedia.org/wikipedia/commons/${photo.path}?nb-sample=1`;
  return `https://upload.wikimedia.org/wikipedia/commons/thumb/${photo.path}/${w}px-${file}?nb-sample=1`;
}

const COMMONS_THUMB = /^(https:\/\/upload\.wikimedia\.org\/wikipedia\/commons\/thumb\/.+\/)(\d+)px-([^/?#]+)(\?.*)$/;

/** A Commons sample photo's address at a smaller width (never larger); any other address unchanged. */
export function smallCommonsPhoto(url: string, width: number): string {
  const m = COMMONS_THUMB.exec(url);
  if (!m) return url;
  const w = thumbWidth(width);
  return w < Number(m[2]) ? `${m[1]}${w}px-${m[3]}${m[4]}` : url;
}

/** The Commons file path ("4/4d/Krar.jpg") in a photo's address, original or thumbnail. */
export function commonsPathOf(url: string): string | null {
  const m = /^https:\/\/upload\.wikimedia\.org\/wikipedia\/commons\/(?:thumb\/)?([0-9a-f]\/[0-9a-f]{2}\/[^/?#]+)/.exec(url);
  return m ? m[1] : null;
}

/** The sizes Flickr serves for every photo: suffix -> longest edge in px. */
export const FLICKR_SIZES = [['w', 400], ['z', 640], ['c', 800], ['b', 1024]] as const;

const flickrSize = (width: number) => (FLICKR_SIZES.find(([, w]) => w >= width) ?? FLICKR_SIZES[FLICKR_SIZES.length - 1])[0];

/** The hotlinked address of a Flickr photo at about `width`, marked as a sample photo. */
export function flickrPhotoUrl(photo: FlickrPhoto, width: number): string {
  return `https://live.staticflickr.com/${photo.server}/${photo.id}_${photo.secret}_${flickrSize(width)}.jpg?nb-sample=1`;
}

const FLICKR_URL = /^(https:\/\/live\.staticflickr\.com\/\d+\/(\d+)_[0-9a-f]+_)([wzcb])(\.jpg\?.*)$/;

/** A Flickr sample photo's address at a smaller size (never larger); any other address unchanged. */
export function smallFlickrPhoto(url: string, width: number): string {
  const m = FLICKR_URL.exec(url);
  if (!m) return url;
  const order = FLICKR_SIZES.map(([s]) => s as string);
  const s = flickrSize(width);
  return order.indexOf(s) < order.indexOf(m[3]) ? `${m[1]}${s}${m[4]}` : url;
}

/** The Flickr photo id in a photo's address. */
export function flickrIdOf(url: string): string | null {
  const m = /^https:\/\/live\.staticflickr\.com\/\d+\/(\d+)_[0-9a-f]+_[a-z]\.jpg/.exec(url);
  return m ? m[1] : null;
}
