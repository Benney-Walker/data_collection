import { strFromU8, unzipSync } from 'fflate';

const DAY = 86_400_000;
const parse = (bytes) => new DOMParser().parseFromString(strFromU8(bytes), 'application/xml');
const all = (node, name) => [...node.getElementsByTagNameNS('*', name)];
const attribute = (el, name) => [...el.attributes].find((a) => a.localName === name)?.value;
// Phonetic guides (rPh) are not part of what the cell shows.
const textOf = (node) => all(node, 't').filter((t) => t.parentNode.localName !== 'rPh').map((t) => t.textContent).join('');

// Excel's built-in date formats, and any custom one that shows a day, month or year.
function showsDate(id, custom) {
  if (custom[id] === undefined) return (id >= 14 && id <= 17) || id === 22 || (id >= 27 && id <= 36) || (id >= 50 && id <= 58);
  const code = custom[id].replace(/"[^"]*"|\\.|\[[^\]]*\]/g, '');
  return /[dy]/i.test(code);
}

function columnIndex(ref) {
  return [...ref.replace(/\d+/g, '')].reduce((sum, ch) => sum * 26 + ch.charCodeAt(0) - 64, 0) - 1;
}

// Excel counts days from 1900, and wrongly counts 29 February 1900 as one. Old Mac files count from 1904.
export function dayToIso(serial, from1904 = false) {
  const day = Math.floor(serial) + (from1904 ? 1462 : 0);
  const date = new Date((day - (day < 60 ? 25_568 : 25_569)) * DAY);
  return Number.isNaN(date.getTime()) ? '' : date.toISOString().slice(0, 10);
}

// The sheets of an Excel file, each as [{ number, cells }], where a cell is { text } or, for a real Excel date, { text, isDate }
// with the text as YYYY-MM-DD.
export function readXlsx(bytes) {
  // Password-protected and pre-2007 files start with this mark instead of being a zip.
  if (bytes[0] === 0xd0 && bytes[1] === 0xcf) {
    throw new Error('This is an older Excel file (.xls) or has a password. Open it in Excel, save it as "Excel Workbook (.xlsx)" with no password, and choose that file.');
  }
  let files;
  try {
    files = unzipSync(bytes, { filter: (f) => /^xl\/(workbook|styles|sharedStrings|worksheets\/[^/]+|_rels\/workbook)\.xml(\.rels)?$/i.test(f.name) });
  } catch {
    files = {};
  }
  if (!files['xl/workbook.xml']) throw new Error('This is not an Excel file. Choose a file that ends in .xlsx.');

  const workbook = parse(files['xl/workbook.xml']);
  const from1904 = ['1', 'true'].includes(all(workbook, 'workbookPr')[0]?.getAttribute('date1904'));
  const targets = Object.fromEntries(all(parse(files['xl/_rels/workbook.xml.rels']), 'Relationship')
    .map((r) => [r.getAttribute('Id'), new URL(r.getAttribute('Target'), 'file:///xl/').pathname.slice(1)]));
  const strings = files['xl/sharedStrings.xml'] ? all(parse(files['xl/sharedStrings.xml']), 'si').map(textOf) : [];
  let dateStyles = [];
  if (files['xl/styles.xml']) {
    const styles = parse(files['xl/styles.xml']);
    const custom = Object.fromEntries(all(styles, 'numFmt').map((f) => [f.getAttribute('numFmtId'), f.getAttribute('formatCode')]));
    dateStyles = all(all(styles, 'cellXfs')[0] ?? styles, 'xf').map((xf) => showsDate(Number(xf.getAttribute('numFmtId')), custom));
  }

  function read(c) {
    const type = c.getAttribute('t');
    if (type === 'inlineStr') return { text: textOf(c).trim() };
    const value = all(c, 'v')[0]?.textContent ?? '';
    if (!value || type === 'e') return { text: '' };
    if (type === 's') return { text: (strings[Number(value)] ?? '').trim() };
    if (type === 'b') return { text: value === '1' ? 'Yes' : 'No' };
    if (type === 'str') return { text: value.trim() };
    if (type === 'd') return { text: value.slice(0, 10), isDate: true };
    if (dateStyles[Number(c.getAttribute('s') ?? 0)]) return { text: dayToIso(Number(value), from1904), isDate: true };
    return { text: String(Number(value)) };
  }

  return all(workbook, 'sheet').map((sheet) => files[targets[attribute(sheet, 'id')]]).filter(Boolean).map((file) => {
    let number = 0;
    return all(parse(file), 'row').map((row) => {
      number = Number(row.getAttribute('r')) || number + 1;
      const cells = [];
      let at = -1;
      for (const c of all(row, 'c')) {
        at = c.getAttribute('r') ? columnIndex(c.getAttribute('r')) : at + 1;
        cells[at] = read(c);
      }
      return { number, cells };
    });
  });
}
