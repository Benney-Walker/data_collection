import { today } from './questions.js';

// Someone whose dedication has a date was dedicated, even if the Yes or No question was left empty.
export const dedication = (data) => data.dedicated || (data.dedicationDate ? 'Yes' : '');

// A birth date after this one means younger than `age` years today.
function bornAfter(age) {
  const now = today();
  return `${String(now.slice(0, 4) - age).padStart(4, '0')}${now.slice(4)}`;
}

const isIso = (v) => /^\d{4}-\d\d-\d\d$/.test(v);

// `under` is an age, or '' for everyone. `dedicated` is 'Yes', 'No', 'unknown' or '' for all. The dates only count for
// 'Yes'. Dedicated people with no date can't be placed in a range, so they come back in `undated` and not in `found`.
export function filterKids(items, { under, assemblyId, dedicated, from, to }) {
  const after = under === '' ? '' : bornAfter(Number(under));
  const first = dedicated === 'Yes' && isIso(from) ? from : '';
  const last = dedicated === 'Yes' && isIso(to) ? to : '';
  const found = [];
  const undated = [];
  for (const item of items) {
    const { data } = item.entry;
    if (after && !(data.dateOfBirth > after)) continue;
    if (assemblyId && String(item.assembly.id) !== assemblyId) continue;
    if (dedicated && (dedication(data) || 'unknown') !== dedicated) continue;
    const date = data.dedicationDate;
    if ((first || last) && !date) undated.push(item);
    else if ((!first || date >= first) && (!last || date <= last)) found.push(item);
  }
  return { found, undated };
}
