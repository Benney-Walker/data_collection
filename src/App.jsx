import Admin from './Admin.jsx'
import Collect from './Collect.jsx'
import Login from './Login.jsx'
import { useLogin } from './login.js'
import { openAt } from './useHash.js'

const isAdmin = /^\/admin\/?$/.test(window.location.pathname)
const hash = window.location.hash.slice(1)

// Collectors always start by choosing an assembly. A link to one assembly's records opens those records.
const parent = hash.replace(/^(import|duplicates)-/, 'assembly-')
openAt(isAdmin && hash ? [...new Set([parent, hash])] : [])
if (!isAdmin) window.history.scrollRestoration = 'manual'

export default function App() {
  const login = useLogin()
  if (!isAdmin) return <Collect />
  return login ? <Admin /> : <Login />
}
