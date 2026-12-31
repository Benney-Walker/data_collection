import { setLogin } from './login.js';

const BASE = import.meta.env.VITE_API_URL;

async function send(path, options, base = BASE) {
  let res;
  try {
    res = await fetch(`${base}/api${path}`, options);
  } catch {
    throw new Error('Could not reach the server. Check your connection and try again.');
  }
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(json.error ?? 'Something went wrong on the server. Try again.'), { status: res.status });
  return json;
}

const json = (body, method = 'POST') => body && { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) };

const call = (path, body, method) => send(path, json(body, method));

// The admin's requests go through the pages' own address (see vercel.json), so the browser treats the session cookie as this
// site's own. Safari and others block cookies from another address. If the session has ended, the login page comes back.
async function own(path, options) {
  try {
    return await send(path, options, '');
  } catch (e) {
    if (e.status === 401) setLogin('out');
    throw e;
  }
}

const admin = (path, body, method) => own(path, json(body, method));

export const checkLogin = () => own('/login').then(() => setLogin('in'), (e) => { if (e.status !== 401) throw e; });
export const login = (username, password) => own('/login', { method: 'POST', body: new URLSearchParams({ username, password }) }).then(() => setLogin('in'));
export const logout = () => own('/logout', { method: 'POST' }).then(() => setLogin('out'));

export const getAssemblies = () => call('/assemblies');
export const addAssembly = (name) => admin('/assemblies', { name });
export const renameAssembly = (id, name) => admin(`/assemblies/${id}`, { name }, 'PUT');
export const submit = (submission) => call('/submissions', submission);
export const importMembers = (assemblyId, rows) => admin(`/assemblies/${assemblyId}/import`, { rows });
export const getSubmissions = (assemblyId) => admin(`/assemblies/${assemblyId}/submissions`);
// Just enough to tell people apart. The full answers come only for the one who is chosen.
export const searchMembers = (assemblyId, name) => call(`/assemblies/${assemblyId}/members?search=${encodeURIComponent(name)}`);
export const getMember = (id) => call(`/submissions/${id}`);
export const updateMember = (id, version, data) => call(`/submissions/${id}`, { version, data }, 'PUT');
// Changes only the assembly. `from` is where the member was when the page loaded.
export const moveMember = (id, from, to) => admin(`/submissions/${id}/assembly`, { from, to }, 'PUT');
// Every set of duplicates. `kept` marks those the admin already chose to keep.
export const getDuplicates = () => admin('/duplicates?all=true');
// Deletes the removed ones and remembers that the kept ones are different people. Both are lists of { id, version }.
export const resolveDuplicates = (keep, remove) => admin('/duplicates/resolve', { keep, remove });
