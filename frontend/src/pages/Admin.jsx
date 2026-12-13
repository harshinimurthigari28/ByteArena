import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { DifficultyBadge } from '../components/Badges.jsx';

export default function Admin() {
  const [items, setItems] = useState(null);
  const [error, setError] = useState('');
  const load = () => api('/admin/problems').then(setItems).catch((e) => setError(e.message));
  useEffect(() => { load(); }, []);

  async function remove(p) {
    if (!window.confirm(`Delete “${p.title}” and all its submissions? This cannot be undone.`)) return;
    try { await api(`/admin/problems/${p._id}`, { method: 'DELETE' }); load(); } catch (e) { setError(e.message); }
  }
  return (
    <main className="page-shell">
      <div className="mb-6 flex flex-wrap items-center gap-3"><div><p className="eyebrow">Administration</p><h1 className="mt-1 text-2xl font-bold">Manage problems</h1></div><Link to="/admin/contests" className="btn ml-auto">Manage contests</Link><Link to="/admin/new" className="btn btn-primary">＋ New problem</Link></div>
      {error && <p className="mb-3 text-bad">{error}</p>}
      {!items ? <p className="text-mute">Loading…</p> : items.length === 0 ? <p className="text-mute">No problems yet.</p> : (
        <div className="card divide-y divide-edge">
          {items.map((p) => (
            <div key={p._id} className="grid gap-3 px-4 py-4 sm:grid-cols-[minmax(0,1fr)_110px_auto] sm:items-center">
              <Link to={`/problems/${p.slug}`} className="font-semibold hover:text-gold">{p.title}</Link>
              <DifficultyBadge level={p.difficulty} />
              <div className="flex gap-2"><Link to={`/admin/${p._id}`} className="btn flex-1 sm:flex-none">Edit</Link><button className="btn btn-danger flex-1 sm:flex-none" onClick={() => remove(p)}>Delete</button></div>
            </div>
          ))}
        </div>
      )}
    </main>
  );
}
