import fs from 'node:fs';
import { BUSINESS_TAXONOMY, legacyCategoryFor } from '@/lib/businessTaxonomy';
import { getShowroomTemplateSamples, findSamplePlaceholders } from '@/lib/showroomTemplateSamples';
import { serializeShowroomSections } from '@/lib/showroomSectionsCodec';
import { getSectionType } from '@/lib/builderSections';
import { findSamplePhotos } from '@/lib/samplePhotos';
import { fieldRule, checkField } from '@/lib/builderFieldRules';
import { topicsFor, riskyPhrases } from '@/lib/contentRules';
const out: any[] = [];
for (const cat of BUSINESS_TAXONOMY) for (const sub of cat.subcategories) for (const type of sub.types) {
  for (const s of getShowroomTemplateSamples(type, cat.name)) {
    const keys = s.activeSections;
    const unknown = keys.filter(k => !getSectionType(k));
    const sections = serializeShowroomSections(keys, s.formData);
    const published = new Set(keys.flatMap(k => getSectionType(k)?.fields.map(f => f.key) ?? []));
    const placeholders = findSamplePlaceholders(Object.fromEntries(Object.entries(s.formData).filter(([k]) => published.has(k))));
    const wrong = keys.flatMap(k => getSectionType(k)?.fields ?? []).filter(f => f.type==='text'||f.type==='textarea')
      .map(f => ({ key: f.key, problem: checkField(fieldRule(f.key, f.label), s.formData[f.key]) })).filter(x => x.problem);
    const texts: string[] = []; const collect = (v: any) => { if (typeof v==='string') texts.push(v); else if (Array.isArray(v)) v.forEach(collect); else if (v && typeof v==='object') Object.values(v).forEach(collect); };
    collect(sections);
    out.push({ category: cat.name, legacy: legacyCategoryFor(cat.name, type), sub: sub.key, type, sample: s.id, keys, unknown, placeholders, photos: findSamplePhotos(sections).length, wrong,
      risky: texts.flatMap(riskyPhrases).map(h => h.phrase), topics: topicsFor({ main_category: cat.name, type }, sections), sections, formData: s.formData });
  }
}
fs.writeFileSync(process.argv[2], JSON.stringify(out));
console.log(out.length);
