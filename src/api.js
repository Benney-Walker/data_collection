const BASE = import.meta.env.VITE_API_URL ?? 'http://localhost:8080';

async function call(path, body, method = 'POST') {
  let res;
  try {
    res = await fetch(`${BASE}/api${path}`, body && {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error('Could not reach the server. Check your connection and try again.');
  }
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error ?? 'Something went wrong on the server. Try again.');
  return json;
}

export const getAssemblies = () => call('/assemblies');
export const addAssembly = (name) => call('/assemblies', { name });
export const renameAssembly = (id, name) => call(`/assemblies/${id}`, { name }, 'PUT');
export const submit = (submission) => call('/submissions', submission);
export const getSubmissions = (assemblyId) => call(`/assemblies/${assemblyId}/submissions`);
