import { columns, initialData, isShown } from './questions.js';

// A draft is what the collector is filling in now: { id, assemblyId, data }. When it updates a member who is already
// saved, it also has `version` and `original` (what was saved when it was opened), and `parked`, the new member's
// draft it interrupted, if there was one.

const DRAFT = 'member-draft';

export const blank = (assemblyId = '') => ({ id: crypto.randomUUID(), assemblyId, data: initialData() });

export function readDraft() {
  try {
    return JSON.parse(localStorage.getItem(DRAFT)) ?? blank();
  } catch {
    return blank();
  }
}

export function writeDraft(draft) {
  try { localStorage.setItem(DRAFT, JSON.stringify(draft)); } catch { /* storage is blocked: carry on without a draft */ }
}

// The first and last words typed are the first and last names, and anything between them is the middle name.
export function splitName(text) {
  const words = text.trim().split(/\s+/);
  const names = { firstName: words[0], middleName: words.slice(1, -1).join(' '), lastName: words.length > 1 ? words.at(-1) : '' };
  return Object.fromEntries(Object.entries(names).filter(([, v]) => v));
}

export const isUpdate = (draft) => draft.version !== undefined;
export const nameOf = (data) => [data.firstName, data.lastName].filter(Boolean).join(' ');

const same = (a, b) => (a ?? '').trim().toUpperCase() === (b ?? '').trim().toUpperCase();

// Something was typed that hasn't been saved yet.
export function isStarted({ data, original = initialData() }) {
  return columns.some((c) => !same(data[c.id], original[c.id]));
}

export const open = (member, parked) => ({
  id: member.id, assemblyId: member.assemblyId, version: member.version, original: member.data, data: { ...member.data }, parked,
});

// What comes after this draft is saved or given up: the new member it interrupted, or an empty form.
export const after = (draft, assemblyId = draft.assemblyId) => ({ ...(draft.parked ?? blank()), assemblyId });

// Undo is on offer until something else is typed.
export const canUndo = (discarded, draft) => discarded !== null
  && JSON.stringify(draft.data) === JSON.stringify((discarded.parked ?? blank()).data);

export function answers({ data, original }) {
  const result = {};
  for (const c of columns) {
    // A saved answer to a question that isn't showing is kept, unless the collector is the one who hid the question.
    const keep = isShown(c, data) || (original && same(original[c.showIf], data[c.showIf]));
    const v = (data[c.id] ?? '').trim();
    if (v && keep) result[c.id] = v;
  }
  return result;
}

// Someone else saved this member first. Their answers are the starting point, and this collector's own changes go on
// top, except where both changed the same answer. Those are left as the other person saved them, and listed.
export function mergeLatest(draft, latest) {
  const data = { ...latest.data };
  const clashes = [];
  for (const c of columns) {
    const mine = draft.data[c.id];
    if (same(mine, draft.original[c.id]) || same(mine, latest.data[c.id])) continue;
    if (same(latest.data[c.id], draft.original[c.id])) data[c.id] = mine;
    else clashes.push(c.label.replace(' *', ''));
  }
  return { draft: { ...open(latest, draft.parked), data }, clashes };
}
