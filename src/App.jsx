import AdminGate from './AdminGate.jsx'
import Collect from './Collect.jsx'
import { openAt } from './useHash.js'

const isAdmin = /^\/admin\/?$/.test(window.location.pathname)
const hash = window.location.hash.slice(1)

// Collectors always start by choosing an assembly. A link to one assembly's records opens those records.
const parent = hash.replace(/^(import|duplicates)-/, 'assembly-')
openAt(isAdmin && hash ? [...new Set([parent, hash])] : [])
if (!isAdmin) window.history.scrollRestoration = 'manual'

export default function App() {
  return isAdmin ? <AdminGate /> : <Collect />
}
