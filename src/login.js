import { useSyncExternalStore } from 'react';

// The admin's login, kept until this tab is closed. It goes with every admin request, and the backend decides if it is right.

const SAVED = 'admin-login';
const listeners = new Set();

function readSaved() {
  try { return sessionStorage.getItem(SAVED); } catch { return null; }
}

let login = readSaved();

function set(value) {
  login = value;
  try {
    if (value) sessionStorage.setItem(SAVED, value);
    else sessionStorage.removeItem(SAVED);
  } catch { /* storage is blocked: log in again after a refresh */ }
  listeners.forEach((fn) => fn());
}

function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export const encode = (username, password) => `Basic ${btoa(String.fromCharCode(...new TextEncoder().encode(`${username}:${password}`)))}`;
export const getLogin = () => login;
export const saveLogin = set;
export const forgetLogin = () => set(null);
export const useLogin = () => useSyncExternalStore(subscribe, getLogin);
