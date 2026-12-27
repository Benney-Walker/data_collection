import { useSyncExternalStore } from 'react';

// Each screen has its own place in the browser's history, named by the part of the address after the #,
// so the browser's Back and Forward move between screens and a refresh stays on the same one.

const here = window.location.pathname + window.location.search;
const read = () => window.location.hash.slice(1);
const listeners = new Set();
const notify = () => listeners.forEach((fn) => fn());
window.addEventListener('popstate', notify);

function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export const useHash = () => useSyncExternalStore(subscribe, read);

export function push(hash) {
  window.history.pushState({ app: true }, '', `${here}#${hash}`);
  notify();
}

// Moving through the history takes a moment, so a second press before it finishes is ignored.
let moving;
window.addEventListener('popstate', () => { moving = clearTimeout(moving); });
export function go(steps) {
  if (moving) return;
  moving = setTimeout(() => { moving = undefined; }, 500);
  window.history.go(steps);
}

// Someone arriving straight at a screen gets the screens before it put in the history too, so Back leads there
// and not out of the app. After a refresh they are already there.
export function openAt(hashes) {
  if (window.history.state?.app) return;
  window.history.replaceState({ app: true }, '', here);
  hashes.forEach(push);
}
