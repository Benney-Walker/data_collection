import { columns, today } from './questions.js';
import { dayToIso, readXlsx } from './readXlsx.js';
import { clean } from './search.js';

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const longDate = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
export const showDate = (iso) => longDate.format(new Date(iso));
export const labelOf = (column) => column.label.replace(' *', '');

const plain = (s) => clean(s).replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const headingKey = (s) => plain(s).replaceAll(' ', '');
const headings = new Map(columns.map((c) => [headingKey(c.label), c]));

function iso(year, month, day) {
  const text = `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  const date = new Date(text);
  return year >= 1900 && year <= 2100 && !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === text ? text : '';
}

const swap = (date) => iso(+date.slice(0, 4), +date.slice(8), +date.slice(5, 7));
const readsBothWays = (date) => swap(date) !== '' && swap(date) !== date;

// A date typed as text, or '' if it isn't a full date. The member sheet writes the day first.
function readDate(text) {
  let m = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/.exec(text);
  if (m) return iso(+m[1], +m[2], +m[3]);
  m = /^(\d{1,2})\s*[-/.]\s*(\d{1,2})\s*[-/.]\s*(\d{4})$/.exec(text);
  if (m) return iso(+m[3], +m[2], +m[1]) || iso(+m[3], +m[1], +m[2]);
  m = /^(\d{1,2})(?:st|nd|rd|th)?[\s,/.-]+([a-z]{3,9})[\s,/.-]+(\d{4})$/i.exec(text);
  if (m) return iso(+m[3], MONTHS.indexOf(m[2].slice(0, 3).toLowerCase()) + 1, +m[1]);
  m = /^([a-z]{3,9})\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})$/i.exec(text);
  if (m) return iso(+m[3], MONTHS.indexOf(m[1].slice(0, 3).toLowerCase()) + 1, +m[2]);
  // A date that lost its date format shows as a day count. A year alone is a much smaller number.
  return /^\d{5}$/.test(text) ? dayToIso(Number(text)) : '';
}

// "Mr" and "MR." both mean the "Mr." in the list.
function readOption(column, text) {
  const key = headingKey(text);
  return column.options.find((o) => headingKey(o) === key)
    ?? (key && column.options.length === 2 ? column.options.find((o) => headingKey(o)[0] === key) : undefined);
}

// Excel drops the first zero of a phone number that it takes for a number.
const readPhone = (text) => (/^[1-9]\d{8}$/.test(text) ? `0${text}` : text);

function readCell(column, { text, isDate }) {
  if (column.type === 'date') {
    const date = isDate ? iso(+text.slice(0, 4), +text.slice(5, 7), +text.slice(8)) : readDate(text);
    return { value: date, raw: text, bad: !date, typed: !isDate, fromExcel: Boolean(date) && (isDate || /^\d{5}$/.test(text)) };
  }
  if (column.type === 'tel') return { value: readPhone(text), raw: text };
  if (column.options) {
    const option = readOption(column, text);
    // An unlisted title or status is kept as written. An unlisted required answer has to be chosen.
    return { value: option ?? (column.required ? '' : text), raw: text, bad: !option };
  }
  return { value: text, raw: text };
}

// The same row of the same sheet always gets the same id in an assembly, so uploading a file again doesn't save it again.
// `copy` tells identical rows of one sheet apart: 0 for the first, whose id must never change, then 1, 2 and so on.
async function idFor(assemblyId, raw, copy) {
  const bytes = new TextEncoder().encode(JSON.stringify([String(assemblyId), ...raw, ...(copy ? [copy] : [])]));
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)).slice(0, 16);
  hash[6] = (hash[6] & 0x0f) | 0x80;
  hash[8] = (hash[8] & 0x3f) | 0x80;
  return [...hash].map((b) => b.toString(16).padStart(2, '0')).join('').replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5');
}

// Reads the sheet that has the member headings. Nothing is decided here: `review` works out what each row needs.
export async function readMembers(bytes, assemblyId) {
  let found;
  for (const sheet of readXlsx(bytes)) {
    const at = sheet.slice(0, 20).findIndex((row) => {
      const keys = row.cells.map((c) => headings.get(headingKey(c?.text ?? ''))?.id);
      return keys.includes('firstName') && keys.includes('lastName');
    });
    if (at >= 0) {
      found = { head: sheet[at].cells, body: sheet.slice(at + 1) };
      break;
    }
  }
  if (!found) throw new Error('Could not find the headings. The sheet needs the same headings as the member sheet, such as "First Name" and "Last Name".');

  const byPlace = found.head.map((c) => headings.get(headingKey(c?.text ?? '')));
  const present = byPlace.filter(Boolean);
  const twice = present.find((c, i) => present.indexOf(c) !== i);
  if (twice) throw new Error(`The sheet has two columns called "${labelOf(twice)}". Remove or rename one, then choose the file again.`);

  const rows = [];
  const empty = [];
  const ignored = new Set();
  for (const { number, cells } of found.body) {
    const read = {};
    let other = false;
    cells.forEach((cell, i) => {
      if (!cell?.text) return;
      if (byPlace[i]) read[byPlace[i].id] = readCell(byPlace[i], cell);
      else {
        ignored.add(found.head[i]?.text || `column ${i + 1}, which has no heading`);
        other = true;
      }
    });
    if (['firstName', 'middleName', 'lastName', 'dateOfBirth', 'phone'].some((id) => read[id])) rows.push({ number, read });
    else if (other || Object.keys(read).length) empty.push(number);
  }
  const copies = new Map();
  await Promise.all(rows.map(async (row) => {
    const raw = columns.map((c) => row.read[c.id]?.raw ?? '');
    const key = JSON.stringify(raw);
    const copy = copies.get(key) ?? 0;
    copies.set(key, copy + 1);
    row.id = await idFor(assemblyId, raw, copy);
  }));

  // When Excel reads DD/MM/YYYY month first, 26/06/1997 stays as text but 05/03/1963 quietly becomes 3 May.
  // So real dates can be trusted only if one of them has a day above 12 and none was left behind as text.
  const dates = rows.flatMap((r) => columns.filter((c) => c.type === 'date').map((c) => r.read[c.id]).filter((d) => d?.value));
  const leftAsText = dates.find((d) => d.typed && !d.fromExcel && /^\d{1,2}\D+\d{1,2}\D/.test(d.raw) && !readsBothWays(d.value) && d.value.slice(8) > '12');
  const trusted = !leftAsText && dates.some((d) => d.fromExcel && d.value.slice(8) > '12');
  return { rows, empty, ignored: [...ignored], trusted, leftAsText: leftAsText?.raw };
}

const namesOf = (d) => [d.firstName, d.lastName].map((n) => plain(n ?? '')).join(' ').trim();
const sorted = (s) => s.split(' ').filter(Boolean).sort().join(' ');
// First and last name in either order, and every name together, so a middle name in another column still matches.
const nameKeys = (d) => [...new Set([`a ${sorted(namesOf(d))}`, `b ${sorted(`${namesOf(d)} ${plain(d.middleName ?? '')}`)}`])];
const middlesDiffer = (a, b) => plain(a.middleName ?? '') && plain(b.middleName ?? '') && nameKeys(a)[1] !== nameKeys(b)[1]
  && plain(a.middleName) !== plain(b.middleName);

function indexByName(people) {
  const index = new Map();
  for (const p of people) for (const k of nameKeys(p.data)) index.set(k, [...(index.get(k) ?? []), p]);
  return (data) => [...new Set(nameKeys(data).flatMap((k) => index.get(k) ?? []))].filter((p) => !middlesDiffer(p.data, data));
}

// What each row holds and what stands in the way of saving it.
// answers: { [row number]: { [field]: value } }, orders: { "row.field": 'read' | 'swapped' }, wanted: { [row number]: whether to
// save a row that matches someone }. Without a choice, a duplicate is saved for the admin to decide on later, and a different birth date is left out.
export function review(sheet, { answers, orders, wanted }, saved) {
  const savedIds = new Set(saved.map((e) => e.id));
  const sheetIds = new Set(sheet.rows.map((r) => r.id));
  // Someone saved from this same file is matched by id, so they don't count as another person with the same name.
  const findSaved = indexByName(saved.filter((e) => !sheetIds.has(e.id)));
  const earlier = new Map();

  return sheet.rows.map(({ number, id, read }) => {
    const data = {};
    const doubts = [];
    const questions = [];
    const notes = [];
    for (const c of columns) {
      const cell = read[c.id];
      let value = cell?.value ?? '';
      if (cell?.fromExcel && !sheet.trusted && readsBothWays(value)) {
        const order = orders[`${number}.${c.id}`];
        doubts.push({ column: c, read: value, swapped: swap(value), order });
        if (order === 'swapped') value = swap(value);
      }
      const inFuture = c.past && value > today();
      if ((c.required && !value) || inFuture || (cell?.bad && c.type === 'date')) {
        const why = inFuture ? `${labelOf(c)} is in the future (${showDate(value)}).`
          : cell?.bad ? `${labelOf(c)} says "${cell.raw}", which ${c.type === 'date' ? 'is not a full date' : 'is not one of the choices'}.`
            : `${labelOf(c)} is empty.`;
        questions.push({ column: c, why });
        value = answers[number]?.[c.id]?.trim() ?? '';
        if (c.past && value > today()) value = '';
      } else if (cell?.bad) notes.push(`${labelOf(c)} "${cell.raw}" is not one of the app's choices. It will be saved as written.`);
      if (value) data[c.id] = value;
    }
    for (const c of columns) {
      if (c.type !== 'date' || c.past || !data[c.id]) continue;
      if (data[c.id] > today()) notes.push(`${labelOf(c)} is in the future: ${showDate(data[c.id])}.`);
      if (data.dateOfBirth && data[c.id] < data.dateOfBirth) notes.push(`${labelOf(c)} is before the date of birth: ${showDate(data[c.id])}.`);
    }
    if (data.phone && !/^(0\d{9}|\+?233\d{9})$/.test(data.phone.replace(/[\s()-]/g, ''))) notes.push(`Phone may be wrong: ${data.phone}.`);

    // The server's rule for duplicates is the same: matching names and the same birth date.
    const birth = data.dateOfBirth;
    const keys = nameKeys(data);
    const inFile = [...new Set(keys.flatMap((k) => earlier.get(k) ?? []))].filter((r) => !middlesDiffer(r.data, data));
    // In one file, the same name with another birth date is someone else, unless only the day and month are swapped.
    const alike = [...findSaved(data), ...inFile.filter((r) => birth && [birth, swap(birth)].includes(r.data.dateOfBirth))];
    const twin = birth && alike.find((p) => p.data.dateOfBirth === birth);
    let status = 'new';
    if (savedIds.has(id)) status = 'saved';
    else if (twin) status = 'duplicate';
    else if (alike.length) status = 'alike';
    const match = twin || alike[0];
    for (const k of keys) earlier.set(k, [...(earlier.get(k) ?? []), { number, id, data }]);

    const canAdd = status === 'alike' || status === 'duplicate';
    const chosen = status === 'new' || (canAdd && (wanted[number] ?? status === 'duplicate'));
    const missing = columns.some((c) => c.required && !data[c.id]);
    const undecided = doubts.some((d) => !d.order);
    return { number, id, data, doubts, questions, notes, status, match, canAdd, chosen, missing, ready: chosen && !missing && !undecided };
  });
}
