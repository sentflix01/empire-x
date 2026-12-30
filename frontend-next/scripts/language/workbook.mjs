/**
 * Reads and writes the translation workbooks (language/<language>.xlsx).
 *
 * Sheets: "How to translate", "Translations", "Glossary".
 * Translations columns: ID (hidden), Where it appears, English, <Language>,
 * Status, Notes, English when approved (hidden). Only the language and
 * Status columns can be edited; the sheet is protected without a password
 * so nobody changes the English or the IDs by accident.
 */
import fs from 'node:fs';
import ExcelJS from 'exceljs';
import { COL, SHEET, STATUS, STATUS_CHOICES, matchEdgeSpaces } from './shared.mjs';
import { KEEP_AS_IS, FIXED_TERMS } from './glossary.mjs';

const FIXED_DATE = new Date('2026-01-01T00:00:00Z');
const HEADER_FILL = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1F3A5F' } };
const EDIT_FILL = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFF8E1' } };

const text = (v) => {
  if (v == null) return '';
  if (typeof v === 'object' && 'richText' in v) return v.richText.map((r) => r.text).join('');
  if (typeof v === 'object' && 'text' in v) return String(v.text);
  return String(v);
};

/** Rows of an existing workbook: id → { english, translation, status, englishWhenDone }. */
export async function readWorkbook(file) {
  const rows = new Map();
  if (!fs.existsSync(file)) return rows;
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(file);
  const ws = wb.getWorksheet(SHEET);
  if (!ws) throw new Error(`${file}: no "${SHEET}" sheet`);
  ws.eachRow((row, n) => {
    if (n === 1) return;
    const id = text(row.getCell(COL.id).value).trim();
    if (!id) return;
    const english = text(row.getCell(COL.english).value);
    rows.set(id, {
      english,
      translation: matchEdgeSpaces(english, text(row.getCell(COL.translation).value)),
      status: text(row.getCell(COL.status).value).trim(),
      englishWhenDone: text(row.getCell(COL.englishWhenDone).value),
    });
  });
  return rows;
}

/** Glossary translations already typed in by the language team: term → translation. */
export async function readGlossary(file) {
  const out = new Map();
  if (!fs.existsSync(file)) return out;
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(file);
  wb.getWorksheet('Glossary')?.eachRow((row, n) => {
    if (n > 1 && text(row.getCell(3).value)) out.set(text(row.getCell(1).value), text(row.getCell(3).value));
  });
  return out;
}

function guide(ws, lang, counts) {
  ws.columns = [{ width: 110 }];
  const lines = [
    [`${lang.name} (${lang.native}) translation of the Nodbusiness app`, true],
    [''],
    [`${counts.total} lines · ${counts.approved} approved · ${counts.draft} drafts to check · ${counts.changed} with changed English · ${counts.empty} not translated yet`],
    [''],
    ['How to work', true],
    ['1. Open the "Translations" sheet. Each row is one piece of text in the app.'],
    ['2. Read "Where it appears" and "English", then type or correct the text in the yellow column.'],
    ['3. When a row is right, set its Status to "Approved". Only approved rows appear in the app; the rest stay in English.'],
    ['4. "Draft - please check" rows hold a first draft. Correct it if needed, then set "Approved".'],
    ['5. "English changed - please check": the English was edited after approval. Update the translation and approve it again.'],
    ['6. Read the "Notes" column: keep every {{placeholder}} and <b>…</b> or <a>…</a> tag exactly, and follow the plural notes.'],
    ['7. Use the "Glossary" sheet so the same term is always translated the same way.'],
    [''],
    ['Good to know', true],
    ['• The English, the IDs and "Where it appears" are locked so they cannot be changed by accident. Filters still work.'],
    ['• Work area by area (filter "Where it appears"). There is no need to do everything at once.'],
    ['• Keep translations about as short as the English: buttons and menus have little room.'],
    ['• Send the file back as it is (.xlsx). The development team checks it and loads the approved rows into the app.'],
  ];
  lines.forEach(([value, bold], i) => {
    const cell = ws.getCell(i + 1, 1);
    cell.value = value;
    cell.alignment = { wrapText: true, vertical: 'top' };
    if (bold) cell.font = { bold: true, size: i === 0 ? 14 : 12 };
  });
}

function glossarySheet(ws, lang, glossary) {
  ws.columns = [{ header: 'Term', width: 34 }, { header: 'Meaning / rule', width: 70 }, { header: lang.name, width: 36 }];
  ws.getRow(1).eachCell((c) => { c.font = { bold: true, color: { argb: 'FFFFFFFF' } }; c.fill = HEADER_FILL; });
  for (const [term, rule] of KEEP_AS_IS) ws.addRow([term, rule, 'Keep as written']);
  for (const [term, meaning] of FIXED_TERMS) {
    const row = ws.addRow([term, meaning, glossary.get(term) ?? '']);
    row.getCell(3).fill = EDIT_FILL;
    row.getCell(3).protection = { locked: false };
  }
  ws.views = [{ state: 'frozen', ySplit: 1 }];
}

/**
 * Writes one workbook. `rows`: [{ id, area, english, translation, status, notes, englishWhenDone }].
 */
export async function writeWorkbook(file, lang, rows, glossary) {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Nodbusiness';
  wb.created = FIXED_DATE;
  wb.modified = FIXED_DATE;

  const counts = {
    total: rows.length,
    approved: rows.filter((r) => r.status === STATUS.APPROVED).length,
    draft: rows.filter((r) => r.status === STATUS.DRAFT).length,
    changed: rows.filter((r) => r.status === STATUS.CHANGED).length,
  };
  counts.empty = counts.total - counts.approved - counts.draft - counts.changed;

  guide(wb.addWorksheet('How to translate'), lang, counts);

  const ws = wb.addWorksheet(SHEET);
  ws.columns = [
    { header: 'ID', key: 'id', width: 30 },
    { header: 'Where it appears', key: 'area', width: 38 },
    { header: 'English', key: 'english', width: 55 },
    { header: `${lang.name} (${lang.native})`, key: 'translation', width: 55 },
    { header: 'Status', key: 'status', width: 26 },
    { header: 'Notes', key: 'notes', width: 45 },
    { header: 'English when approved', key: 'englishWhenDone', width: 30 },
  ];
  for (const r of rows) ws.addRow(r);

  ws.getColumn(COL.id).hidden = true;
  ws.getColumn(COL.englishWhenDone).hidden = true;
  ws.getRow(1).eachCell((c) => { c.font = { bold: true, color: { argb: 'FFFFFFFF' } }; c.fill = HEADER_FILL; c.alignment = { vertical: 'middle' }; });
  ws.eachRow((row, n) => {
    if (n === 1) return;
    row.alignment = { wrapText: true, vertical: 'top' };
    for (const c of [COL.translation, COL.status]) {
      const cell = row.getCell(c);
      cell.protection = { locked: false };
      cell.fill = EDIT_FILL;
    }
    row.getCell(COL.status).dataValidation = {
      type: 'list',
      allowBlank: true,
      formulae: [`"${STATUS_CHOICES.join(',')}"`],
      showErrorMessage: true,
      errorTitle: 'Status',
      error: `Choose ${STATUS_CHOICES.join(', ')}, or leave it empty.`,
    };
  });
  ws.views = [{ state: 'frozen', ySplit: 1, xSplit: 3 }];
  ws.autoFilter = { from: { row: 1, column: COL.area }, to: { row: rows.length + 1, column: COL.notes } };
  await ws.protect('', { selectLockedCells: true, selectUnlockedCells: true, autoFilter: true, sort: false, formatColumns: true, formatRows: true });

  const gs = wb.addWorksheet('Glossary');
  glossarySheet(gs, lang, glossary);
  await gs.protect('', { selectLockedCells: true, selectUnlockedCells: true, formatColumns: true });

  await wb.xlsx.writeFile(file);
  return counts;
}
