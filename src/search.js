import { columns } from './questions.js';

const clean = (s) => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');

// Every word typed must appear somewhere, so "mensah kofi" finds Kofi Mensah.
export function matches(text, query) {
  const t = clean(text);
  return clean(query).split(/\s+/).every((word) => t.includes(word));
}

export const recordText = (data) => columns.map((c) => data[c.id] ?? '').join(' ');
