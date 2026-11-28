// Measures how different the Studio starter/premium samples and Business Create layouts are
// across the 30 Beauty & Personal Care types. Run from frontend-next/:
//   node ../note/2026-11-28-beauty-personal-care-audit/scripts/template-sameness.cjs
const path = require('node:path');
const jiti = require(require.resolve('jiti', { paths: [process.cwd()] }))(__filename, { alias: { '@': path.resolve('.') }, interopDefault: true });
const { getShowroomTemplateSamples } = jiti(path.resolve('lib/showroomTemplateSamples.ts'));
const { BUSINESS_TAXONOMY } = jiti(path.resolve('lib/businessTaxonomy.ts'));
const layouts = jiti(path.resolve('lib/businessLayouts.ts'));
const cat = BUSINESS_TAXONOMY.find((c) => c.name === 'Beauty & Personal Care');
const types = cat.subcategories.flatMap((s) => s.types.map((t) => ({ t, sub: s.label, layouts: s.layouts })));
const tc = (v) => v.replace(/-/g, ' ').replace(/\s+/g, ' ').trim().replace(/\b\w/g, (c) => c.toUpperCase());
const strip = (o, name) => [name, tc(name), tc(name).toLowerCase()].reduce((str, n) => str.split(n).join('{TYPE}'), JSON.stringify(o));
const out = { types: types.length, samples: {}, layouts: {} };
for (const id of ['starter', 'premium']) {
  const groups = new Map();
  for (const { t } of types) {
    const s = getShowroomTemplateSamples(t, 'Beauty & Personal Care').find((x) => x.id === id);
    const key = strip({ sections: s.activeSections, data: s.formData }, t);
    groups.set(key, [...(groups.get(key) || []), t]);
  }
  out.samples[id] = { distinctContents: groups.size, groups: [...groups.values()].map((g) => g.length > 3 ? `${g.length} types (${g.slice(0, 3).join(', ')}, ...)` : g.join(', ')) };
}
const sample = getShowroomTemplateSamples('Dental Clinic', 'Beauty & Personal Care').find((x) => x.id === 'starter');
out.exampleHairSalonStarter = { sections: sample.activeSections, items: sample.formData.items, services: sample.formData.services, stats: sample.formData.stats };

out.layouts = Object.fromEntries(Object.entries(layouts.BUSINESS_LAYOUTS).map(([k, l]) => [k, strip(l.build ? l.build('X') : l, 'X').slice(0, 160)]));
console.log(JSON.stringify(out, null, 2));
