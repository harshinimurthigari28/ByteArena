import { Link, NavLink } from 'react-router-dom';
import { useState } from 'react';
import { useAuth } from '../auth.jsx';

const link = ({ isActive }) => `rounded-lg px-3 py-2 text-sm font-medium transition-colors ${isActive ? 'bg-raised text-fg' : 'text-mute hover:text-fg'}`;

export default function Navbar() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  return (
    <header className="sticky top-0 z-50 border-b border-edge/90 bg-ink/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center gap-2 px-4 py-3 sm:px-6 lg:px-8">
        <Link to="/" onClick={() => setOpen(false)} className="mr-2 flex items-center gap-2 text-lg font-bold tracking-tight text-fg sm:mr-5">
          <span className="grid h-8 w-8 place-items-center rounded-lg border border-gold/30 bg-gold/10 font-mono text-sm text-gold">BA</span>
          <span>ByteArena</span>
        </Link>
        <nav className="hidden items-center gap-1 md:flex">
          <NavLink to="/" end className={link}>Problems</NavLink>
          <NavLink to="/contests" className={link}>Contests</NavLink>
          <NavLink to="/study-plans" className={link}>Study plans</NavLink>
          <NavLink to="/leaderboards" className={link}>Leaderboard</NavLink>
          {user && <NavLink to="/dashboard" className={link}>Dashboard</NavLink>}
          {user?.role === 'admin' && <NavLink to="/admin" className={link}>Admin</NavLink>}
        </nav>
        <div className="ml-auto hidden items-center gap-3 md:flex">
          {user ? (
            <>
              <span className="rounded-full border border-edge bg-panel px-3 py-1.5 text-sm text-mute">{user.username}</span>
              <button className="btn !px-3" onClick={logout}>Sign out</button>
            </>
          ) : (
            <>
              <Link to="/login" className="btn !border-transparent !bg-transparent">Sign in</Link>
              <Link to="/register" className="btn btn-primary">Create account</Link>
            </>
          )}
        </div>
        <button type="button" aria-expanded={open} aria-label="Toggle navigation" className="btn ml-auto !px-3 md:hidden" onClick={() => setOpen((v) => !v)}>
          <span className="text-lg leading-none">{open ? '×' : '☰'}</span>
        </button>
      </div>
      {open && (
        <nav className="border-t border-edge px-4 py-3 md:hidden">
          <div className="mx-auto flex max-w-7xl flex-col gap-1">
            <NavLink to="/" end className={link} onClick={() => setOpen(false)}>Problems</NavLink>
            <NavLink to="/contests" className={link} onClick={() => setOpen(false)}>Contests</NavLink>
            <NavLink to="/study-plans" className={link} onClick={() => setOpen(false)}>Study plans</NavLink>
            <NavLink to="/leaderboards" className={link} onClick={() => setOpen(false)}>Leaderboard</NavLink>
            {user && <NavLink to="/dashboard" className={link} onClick={() => setOpen(false)}>Dashboard</NavLink>}
            {user?.role === 'admin' && <NavLink to="/admin" className={link} onClick={() => setOpen(false)}>Admin</NavLink>}
            {user ? <button className="btn mt-2" onClick={() => { logout(); setOpen(false); }}>Sign out</button> : (
              <div className="mt-2 grid grid-cols-2 gap-2"><Link to="/login" className="btn" onClick={() => setOpen(false)}>Sign in</Link><Link to="/register" className="btn btn-primary" onClick={() => setOpen(false)}>Create account</Link></div>
            )}
          </div>
        </nav>
      )}
    </header>
  );
}
