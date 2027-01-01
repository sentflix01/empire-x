/**
 * The server's copy of the Amharic business type and category names, so the
 * main Search can find "ቡና ቤት" (backend/lib/amharicBusinessSearch.ts).
 * Written by language:import and checked by language:check.
 */
import path from 'node:path';
import { REPO } from './shared.mjs';

export const SERVER_NAMES_FILE = path.join(REPO, 'backend', 'lib', 'businessNamesAmharic.ts');

export function serverNames(english, amharic) {
  const list = (group) => Object.entries(english.businessType[group])
    .filter(([key]) => amharic.businessType?.[group]?.[key])
    .map(([key, name]) => `  [${JSON.stringify(name)}, ${JSON.stringify(amharic.businessType[group][key])}],`)
    .join('\n');
  return `/**
 * Amharic names of the business types and main categories: [saved English name, Amharic name].
 * Generated from language/amharic.xlsx by \`npm run language:import\` in frontend-next/. Do not edit by hand.
 */
export const AMHARIC_TYPES: ReadonlyArray<readonly [string, string]> = [
${list('type')}
];

export const AMHARIC_MAIN_CATEGORIES: ReadonlyArray<readonly [string, string]> = [
${list('main')}
];
`;
}
