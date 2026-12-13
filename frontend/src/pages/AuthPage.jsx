import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth.jsx';

export default function AuthPage({ mode }) {
  const isLogin = mode === 'login';
  const { login, register } = useAuth();
  const nav = useNavigate();
  const loc = useLocation();
  const [f, setF] = useState({ username: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    setBusy(true); setError('');
    try {
      if (isLogin) await login(f.email, f.password); else await register(f.username, f.email, f.password);
      nav(loc.state?.from || '/', { replace: true });
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  }

  return (
    <main className="mx-auto grid min-h-[calc(100vh-65px)] max-w-6xl items-center gap-8 px-4 py-10 sm:px-6 lg:grid-cols-[1fr_430px]">
      <section className="hidden lg:block">
        <p className="eyebrow">ByteArena</p>
        <h1 className="mt-3 max-w-xl text-4xl font-bold leading-tight">Practice with purpose.<br/><span className="text-gold">Compete with confidence.</span></h1>
        <p className="mt-5 max-w-lg text-mute">Solve curated coding challenges, inspect submissions, and track your progress across difficulties.</p>
      </section>
      <div>
      <h1 className="mb-5 text-2xl font-bold">{isLogin ? 'Welcome back' : 'Create your account'}</h1>
      <form onSubmit={submit} className="card space-y-4 p-5 sm:p-6">
        {!isLogin && <div><label className="label" htmlFor="u">Username</label><input id="u" placeholder="codingchamp" value={f.username} onChange={set('username')} required minLength={3} maxLength={30} /></div>}
        <div><label className="label" htmlFor="e">Email</label><input id="e" type="email" placeholder="you@example.com" value={f.email} onChange={set('email')} required /></div>
        <div><label className="label" htmlFor="p">Password</label><input id="p" type="password" value={f.password} onChange={set('password')} required minLength={isLogin ? 1 : 8} />{!isLogin && <p className="mt-1 text-xs text-mute">At least 8 characters.</p>}</div>
        {error && <p role="alert" className="text-sm text-bad">{error}</p>}
        <button className="btn btn-primary w-full" disabled={busy}>{busy ? 'Please wait…' : isLogin ? 'Sign in' : 'Create account'}</button>
      </form>
      <p className="mt-4 text-sm text-mute">
        {isLogin ? <>New here? <Link className="text-gold" to="/register">Create an account</Link></> : <>Already registered? <Link className="text-gold" to="/login">Sign in</Link></>}
      </p>
      </div>
    </main>
  );
}
