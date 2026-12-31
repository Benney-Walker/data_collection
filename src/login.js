import { useSyncExternalStore } from 'react';

// Whether the admin is logged in, as last heard from the backend: 'unknown' until it has answered, then 'in' or 'out'.
// The session itself is in a cookie that scripts can't read, so nothing about it is kept here.

const listeners = new Set();
let status = 'unknown';

export function setLogin(value) {
  status = value;
  listeners.forEach((fn) => fn());
}

function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export const useLogin = () => useSyncExternalStore(subscribe, () => status);
