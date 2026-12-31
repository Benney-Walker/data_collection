import { forgetLogin, getLogin } from './login.js';

const BASE = import.meta.env.VITE_API_URL;

async function call(path, body, method = 'POST', login = null) {
  let res;
  try {
    res = await fetch(`${BASE}/api${path}`, (body || login) && {
      method: body ? method : 'GET',
      headers: { ...(body && { 'Content-Type': 'application/json' }), ...(login && { Authorization: login }) },
      body: body && JSON.stringify(body),
    });
  } catch {
    throw new Error('Could not reach the server. Check your connection and try again.');
  }
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(json.error ?? 'Something went wrong on the server. Try again.'), { status: res.status });
  return json;
}

// The backend refuses these without the admin's login. If it stops accepting the saved one, the login page comes back.
async function admin(path, body, method) {
  const login = getLogin();
  try {
    return await call(path, body, method, login);
  } catch (e) {
    if (e.status === 401 && getLogin() === login) forgetLogin();
    throw e;
  }
}

export const checkLogin = (login) => call('/login', undefined, undefined, login);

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
