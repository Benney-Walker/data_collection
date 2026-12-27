import Admin from './Admin.jsx'
import Collect from './Collect.jsx'

const Page = /^\/admin\/?$/.test(window.location.pathname) ? Admin : Collect

export default function App() {
  return <Page />
}
