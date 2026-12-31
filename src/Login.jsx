import { useState } from 'react';
import { login } from './api.js';

export default function Login() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [shown, setShown] = useState(false);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState('');

  async function submit(e) {
    e.preventDefault();
    setChecking(true);
    setError('');
    try {
      await login(username.trim(), password);
    } catch (err) {
      setError(err.message);
      setChecking(false);
    }
  }

  return (
    <div className="login">
      <header>
        <h1>Admin login</h1>
        <p>See, download and manage the records collected.</p>
      </header>
      <main>
        <form onSubmit={submit}>
          <label className="field">Username
            <input value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck="false" required />
          </label>
          <div className="password">
            <label className="field">Password
              <input type={shown ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" autoCapitalize="none" autoCorrect="off" spellCheck="false" required />
            </label>
            <button type="button" className="link" aria-label={shown ? 'Hide password' : 'Show password'} onClick={() => setShown(!shown)}>{shown ? 'Hide' : 'Show'}</button>
          </div>
          {error && <p className="msg bad" role="alert">{error}</p>}
          <button disabled={checking}>{checking ? 'Logging in…' : 'Log in'}</button>
          <p className="hint">{checking ? 'This can take about a minute if nobody has used the app for a while.' : <>Collecting member details? <a href="/">Go to the form</a></>}</p>
        </form>
      </main>
    </div>
  );
}
