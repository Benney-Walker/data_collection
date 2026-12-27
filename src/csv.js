import { columns } from './questions.js';
import { saveFile } from './saveFile.js';

function cell(value) {
  let s = String(value ?? '');
  // The form is public, so stop typed-in text from running as a formula in Excel. Numbers and phone numbers pass through.
  if (/^[=@+\-\t\r]/.test(s) && !/^[+-]?[\d\s.()-]+$/.test(s)) s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
}

// Same columns, headings and order as the member sheet. Dates stay YYYY-MM-DD, which the sheet accepts and which
// Excel reads the same way everywhere. It would swap day and month in DD/MM/YYYY on a US-format computer.
export function toCsv(entries, fields = columns) {
  const rows = [fields.map((c) => c.label), ...entries.map((e) => fields.map((c) => e.data[c.id]))];
  return rows.map((r) => r.map(cell).join(',')).join('\r\n');
}

// The leading mark makes Excel read accented letters correctly.
export const downloadCsv = (name, entries, fields) => saveFile(name, 'csv', ['\ufeff', toCsv(entries, fields)], 'text/csv;charset=utf-8');
