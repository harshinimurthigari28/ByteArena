import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import { DifficultyBadge } from '../components/Badges.jsx';

export default function Problems() {
  const { user } = useAuth();
  const [items, setItems] = useState(null);
  const [solved, setSolved] = useState(new Set());
  const [difficulty, setDifficulty] = useState('');
  const [topic, setTopic] = useState('');
  const [tag, setTag] = useState('');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [meta, setMeta] = useState({ topics: [], tags: [], difficulties: [] });
  const [pagination, setPagination] = useState({ total: 0, page: 1, pages: 1 });
  const [error, setError] = useState('');

  useEffect(() => {
    api('/problems/filters').then(setMeta).catch(() => {});
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      const p = new URLSearchParams();
      if (difficulty) p.set('difficulty', difficulty);
      if (topic) p.set('topic', topic);
      if (tag) p.set('tag', tag);
      if (q.trim()) p.set('q', q.trim());
      p.set('page', String(page));
      p.set('limit', '20');
      api('/problems?' + p).then((data) => {
        setItems(data.items);
        setPagination({ total: data.total, page: data.page, pages: data.pages });
      }).catch((e) => setError(e.message));
    }, 200);
    return () => clearTimeout(t);
  }, [difficulty, topic, tag, q, page]);

  const resetPage = (setter) => (value) => { setter(value); setPage(1); };

  useEffect(() => {
    if (user) api('/stats/me').then((s) => setSolved(new Set(s.solvedSlugs))).catch(() => {});
    else setSolved(new Set());
  }, [user]);

  return (
    <main className="page-shell">
      <section className="mb-6 overflow-hidden rounded-2xl border border-edge bg-gradient-to-r from-panel to-raised/30 px-5 py-7 sm:px-8">
        <p className="eyebrow">Practice arena</p>
        <div className="mt-2 flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
          <div><h1 className="text-2xl font-bold sm:text-3xl">Problem library</h1><p className="mt-2 max-w-xl text-sm text-mute">Build your skills with focused algorithm challenges and instant code judging.</p></div>
          {items && <div className="flex gap-2"><span className="rounded-lg border border-edge bg-ink/40 px-3 py-2 text-sm"><strong className="text-fg">{pagination.total}</strong> <span className="text-mute">problems</span></span></div>}
        </div>
      </section>
      <section className="card mb-4 p-3 sm:p-4">
        <div className="grid gap-3 md:grid-cols-[1fr_160px_160px_160px]">
          <div className="relative"><span className="absolute left-3 top-1/2 -translate-y-1/2 text-mute">⌕</span><input aria-label="Search problems" className="!pl-9" placeholder="Search problems, topics or tags" value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} /></div>
          <select aria-label="Topic" value={topic} onChange={(e) => resetPage(setTopic)(e.target.value)}>
            <option value="">All topics</option>{meta.topics.map((v) => <option key={v}>{v}</option>)}
          </select>
          <select aria-label="Tag" value={tag} onChange={(e) => resetPage(setTag)(e.target.value)}>
            <option value="">All tags</option>{meta.tags.map((v) => <option key={v}>{v}</option>)}
          </select>
          <select aria-label="Difficulty" value={difficulty} onChange={(e) => resetPage(setDifficulty)(e.target.value)}>
            <option value="">All difficulties</option>{(meta.difficulties.length ? meta.difficulties : ['Easy', 'Medium', 'Hard']).map((v) => <option key={v}>{v}</option>)}
          </select>
        </div>
      </section>
      {error && <p className="text-bad">{error}</p>}
      {!items && !error && <p className="text-mute">Loading…</p>}
      {items && items.length === 0 && <p className="text-mute">No problems match. {user?.role === 'admin' ? <Link className="text-gold" to="/admin/new">Add one</Link> : 'Check back soon.'}</p>}
      {items?.length > 0 && (
        <>
        <div className="card overflow-hidden">
          <div className="hidden grid-cols-[28px_minmax(0,1fr)_180px_110px] gap-4 border-b border-edge px-5 py-3 text-xs font-semibold uppercase tracking-wider text-mute sm:grid"><span></span><span>Problem</span><span>Tags</span><span>Difficulty</span></div>
          <div className="divide-y divide-edge">
          {items.map((p) => (
            <Link key={p.id || p._id} to={`/problems/${p.slug}`} className="grid gap-3 px-4 py-4 transition-colors hover:bg-raised/60 sm:grid-cols-[28px_minmax(0,1fr)_180px_110px] sm:items-center sm:gap-4 sm:px-5">
              <span className={`grid h-6 w-6 place-items-center rounded-full border text-xs ${solved.has(p.slug) ? 'border-ok/30 bg-ok/10 text-ok' : 'border-edge text-transparent'}`} title="Solved" aria-label={solved.has(p.slug) ? 'Solved' : ''}>✓</span>
              <span className="font-semibold text-fg">{p.title}</span>
              <span className="flex flex-wrap gap-1.5 text-xs text-mute">{(p.tags || []).map((t) => <span key={t} className="rounded-md border border-edge px-2 py-1">{t}</span>)}</span>
              <DifficultyBadge level={p.difficulty} />
            </Link>
          ))}
          </div>
        </div>
        {pagination.pages > 1 && (
          <div className="mt-4 flex items-center justify-center gap-2">
            <button className="btn" disabled={pagination.page <= 1} onClick={() => setPage((v) => v - 1)}>Previous</button>
            <span className="px-3 text-sm text-mute">Page {pagination.page} of {pagination.pages}</span>
            <button className="btn" disabled={pagination.page >= pagination.pages} onClick={() => setPage((v) => v + 1)}>Next</button>
          </div>
        )}
        </>
      )}
    </main>
  );
}
