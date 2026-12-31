import { useCallback, useEffect, useState } from 'react';
import { checkLogin } from './api.js';
import Admin from './Admin.jsx';
import Header from './Header.jsx';
import Login from './Login.jsx';
import { useLogin } from './login.js';

// Shows the admin page to someone who is logged in, and the login page to anyone else.
export default function AdminGate() {
  const login = useLogin();
  const [error, setError] = useState('');
  const check = useCallback(() => checkLogin().then(() => setError(''), (e) => setError(e.message)), []);
  useEffect(() => { check(); }, [check]);

  if (login === 'in') return <Admin />;
  if (login === 'out') return <Login />;
  return (
    <div className="admin">
      <Header><h1>{error ? 'Admin' : 'Loading…'}</h1></Header>
      <main className="wrap">
        {error ? <p className="msg bad" role="alert">{error} <button type="button" className="link" onClick={check}>Try again</button></p>
          : <p className="msg">The first load can take about a minute.</p>}
      </main>
    </div>
  );
}
