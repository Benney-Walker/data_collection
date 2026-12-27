import { today } from './questions.js';

// Dates are typed and shown day first, as in Ghana, and stored as YYYY-MM-DD.

const words = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const isIso = (v) => /^\d{4}-\d\d-\d\d$/.test(v);

export const inWords = (iso) => words.format(new Date(iso));
export const toTyped = (v) => (isIso(v) ? v.split('-').reverse().join('/') : v);

// '05/03/1963' or '05031963' gives '1963-03-05'. Text that isn't a whole, real date stays as it is.
export function fromTyped(typed) {
  const parts = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(typed) ?? /^(\d\d)(\d\d)(\d{4})$/.exec(typed);
  if (!parts) return typed;
  const iso = `${parts[3]}-${parts[2].padStart(2, '0')}-${parts[1].padStart(2, '0')}`;
  const date = new Date(iso);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === iso ? iso : typed;
}

// Tidies the text after each key press. The slashes are put in while typing, because a phone's number pad doesn't have
// one. A correction in the middle (`atEnd` false) is left alone, so the cursor stays where it is.
export function tidy(text, before, atEnd) {
  if (isIso(text.trim())) return toTyped(text.trim());
  let t = text.replace(/[.\- ]/g, '/').replace(/[^\d/]/g, '').slice(0, 10);
  if (!atEnd) return t;
  t = t.replace(/\/{2,}/g, '/').replace(/^\//, '');
  if (/^\d{8}$/.test(t)) return `${t.slice(0, 2)}/${t.slice(2, 4)}/${t.slice(4)}`;
  if (text.length > before.length) {
    if (/^[4-9]$/.test(t)) t = `0${t}`;
    t = t.replace(/^(\d{1,2}\/)([2-9])$/, '$10$2');
    if (/^(\d{1,2}\/)?\d{2}$/.test(t)) t += '/';
  }
  return t;
}

// Why an answer to a date question can't be saved, or '' if it can.
export function dateProblem(q, data) {
  const v = data[q.id] ?? '';
  if (!v) return '';
  if (!isIso(v)) {
    return /^\d{1,2}\/\d{1,2}\/\d{4}$/.test(v)
      ? `There is no date ${v}. Type the day first, then the month, then the year.`
      : 'Type the whole date: day, month and all four numbers of the year, such as 05/03/1963.';
  }
  if (v < '1900-01-01') return 'The year must be 1900 or later.';
  if (q.past && v > today()) return 'This date is in the future.';
  if (v > '2100-01-01') return 'The year must be 2100 or earlier.';
  const first = q.notBefore && data[q.notBefore];
  if (first && isIso(first) && v < first) return `This is before the date of birth, ${inWords(first)}.`;
  return '';
}
