import Admin from './Admin.jsx'
import Collect from './Collect.jsx'
import { openAt } from './useHash.js'

const isAdmin = /^\/admin\/?$/.test(window.location.pathname)
const hash = window.location.hash.slice(1)

// Collectors always start by choosing an assembly. A link to one assembly's records opens those records.
openAt(isAdmin && hash ? [hash.replace('import-', 'assembly-'), hash].slice(hash.startsWith('import-') ? 0 : 1) : [])
if (!isAdmin) window.history.scrollRestoration = 'manual'

export default function App() {
  return isAdmin ? <Admin /> : <Collect />
}
