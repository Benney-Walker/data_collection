import { strToU8, zipSync } from 'fflate';
import { columns } from './questions.js';
import { saveFile } from './saveFile.js';

// An Excel file is a zip of XML files. This writes the few that one plain sheet needs.

const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const MAIN = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const PACKAGE = 'http://schemas.openxmlformats.org/package/2006';
const TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml';
const [TEXT, HEADING, DATE] = [1, 2, 3]; // positions in cellXfs below

const escape = (s) => s
  // eslint-disable-next-line no-control-regex
  .replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\ufffe\uffff]/g, '')
  .replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

function columnName(i) {
  return i < 26 ? String.fromCharCode(65 + i) : columnName(Math.floor(i / 26) - 1) + columnName(i % 26);
}

// Excel counts days from 1900, and wrongly counts 29 February 1900 as one.
function dayNumber(iso) {
  const ms = /^\d{4}-\d\d-\d\d$/.test(iso) ? Date.parse(iso) : NaN;
  const days = ms / 86_400_000 + 25_569;
  return days > 60 ? days : days - 1;
}

function cell(ref, value, style) {
  return `<c r="${ref}" s="${style}" t="inlineStr"><is><t xml:space="preserve">${escape(value)}</t></is></c>`;
}

// Capitals are wider than small letters, and Excel measures columns in digits.
const widthOf = (s) => [...s].reduce((sum, ch) => sum + (/[MW@]/.test(ch) ? 1.7 : /\p{Lu}/u.test(ch) ? 1.25 : 1), 0);

// Same headings and order as the member sheet. Answers are text, so phone numbers keep their leading zero. Dates are
// real dates shown with the month as a word, so day and month can't be mixed up.
export function toXlsx(entries, fields = columns) {
  const widths = fields.map((c) => widthOf(c.label) * 1.1);
  const heading = fields.map((c, i) => cell(`${columnName(i)}1`, c.label, HEADING)).join('');
  const rows = entries.map(({ data }, r) => fields.map((c, i) => {
    const value = String(data[c.id] ?? '');
    if (!value) return '';
    const ref = `${columnName(i)}${r + 2}`;
    const day = c.type === 'date' ? dayNumber(value) : NaN;
    widths[i] = Math.max(widths[i], day >= 1 ? 11 : widthOf(value));
    return day >= 1 ? `<c r="${ref}" s="${DATE}"><v>${day}</v></c>` : cell(ref, value, TEXT);
  }).join(''));

  const cols = widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${Math.min(w + 2.5, 255).toFixed(1)}" customWidth="1"/>`).join('');
  const all = `A1:${columnName(fields.length - 1)}${rows.length + 1}`;
  const files = {
    '[Content_Types].xml': `<Types xmlns="${PACKAGE}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${TYPE}.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="${TYPE}.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="${TYPE}.styles+xml"/></Types>`,
    '_rels/.rels': `<Relationships xmlns="${PACKAGE}/relationships"><Relationship Id="rId1" Type="${REL}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    'xl/workbook.xml': `<workbook xmlns="${MAIN}" xmlns:r="${REL}"><bookViews><workbookView/></bookViews><sheets><sheet name="Members" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    'xl/_rels/workbook.xml.rels': `<Relationships xmlns="${PACKAGE}/relationships"><Relationship Id="rId1" Type="${REL}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${REL}/styles" Target="styles.xml"/></Relationships>`,
    // The heading colours are the member sheet's own.
    'xl/styles.xml': `<styleSheet xmlns="${MAIN}"><numFmts count="1"><numFmt numFmtId="164" formatCode="dd\\ mmm\\ yyyy"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFDC3545"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="4"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="49" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/><xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyAlignment="1"><alignment horizontal="left"/></xf></cellXfs></styleSheet>`,
    'xl/worksheets/sheet1.xml': `<worksheet xmlns="${MAIN}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${cols}</cols><sheetData><row r="1">${heading}</row>${rows.map((cells, r) => `<row r="${r + 2}">${cells}</row>`).join('')}</sheetData><ignoredErrors><ignoredError sqref="${all}" numberStoredAsText="1"/></ignoredErrors></worksheet>`,
  };
  return zipSync(Object.fromEntries(Object.entries(files).map(([path, xml]) => [path, strToU8(XML + xml)])));
}

export const downloadXlsx = (name, entries, fields) => saveFile(name, 'xlsx', [toXlsx(entries, fields)], `${TYPE}.sheet`);
