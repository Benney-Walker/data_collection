import { columns } from './questions.js';

export const clean = (s) => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');

// Every word typed must appear somewhere, so "mensah kofi" finds Kofi Mensah.
const hasWords = (cleaned, query) => clean(query).split(/\s+/).every((word) => cleaned.includes(word));

export const matches = (text, query) => hasWords(clean(text), query);

// Each record's searchable text is worked out once and kept, so searching thousands of records stays quick.
const texts = new WeakMap();
export function recordMatches(data, query) {
  if (!texts.has(data)) texts.set(data, clean(columns.map((c) => data[c.id] ?? '').join(' ')));
  return hasWords(texts.get(data), query);
}
