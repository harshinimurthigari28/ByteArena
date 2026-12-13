import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api } from '../api.js';

const blank = { title: '', description: '', difficulty: 'Easy', topics: '', tags: '', timeLimitMs: 2000, memoryLimitMb: 128, testCases: [{ input: '', expectedOutput: '', isSample: true }] };

export default function ProblemForm() {
  const { id } = useParams();
  const nav = useNavigate();
  const [f, setF] = useState(blank);
  const [loading, setLoading] = useState(!!id);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!id) return;
    api(`/admin/problems/${id}`).then((p) => setF({ ...p, topics: (p.topics || []).join(', '), tags: (p.tags || []).join(', ') })).catch((e) => setError(e.message)).finally(() => setLoading(false));
  }, [id]);

  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const setTc = (i, patch) => setF({ ...f, testCases: f.testCases.map((t, j) => (j === i ? { ...t, ...patch } : t)) });

  async function save(e) {
    e.preventDefault();
    setBusy(true); setError('');
    const body = {
      ...f,
      topics: f.topics.split(',').map((t) => t.trim()).filter(Boolean),
      tags: f.tags.split(',').map((t) => t.trim()).filter(Boolean),
    };
    try {
      await api(id ? `/admin/problems/${id}` : '/admin/problems', { method: id ? 'PUT' : 'POST', body });
      nav('/admin');
    } catch (err) { setError(err.message); setBusy(false); }
  }

  if (loading) return <p className="p-8 text-mute">Loading…</p>;
  return (
    <main className="page-shell max-w-4xl">
      <p className="eyebrow">Problem editor</p>
      <h1 className="mb-6 mt-1 text-2xl font-bold">{id ? 'Edit problem' : 'Create problem'}</h1>
      <form onSubmit={save} className="card space-y-5 p-4 sm:p-6">
        <div><label className="label" htmlFor="t">Title</label><input id="t" required value={f.title} onChange={set('title')} /></div>
        <div><label className="label" htmlFor="d">Description (plain text)</label><textarea id="d" required rows={8} value={f.description} onChange={set('description')} /></div>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <div><label className="label" htmlFor="df">Difficulty</label><select id="df" value={f.difficulty} onChange={set('difficulty')}><option>Easy</option><option>Medium</option><option>Hard</option></select></div>
          <div><label className="label" htmlFor="tl">Time limit (ms)</label><input id="tl" type="number" min={500} max={10000} value={f.timeLimitMs} onChange={set('timeLimitMs')} /></div>
          <div><label className="label" htmlFor="ml">Memory (MB)</label><input id="ml" type="number" min={32} max={512} value={f.memoryLimitMb} onChange={set('memoryLimitMb')} /></div>
          <div><label className="label" htmlFor="tp">Topics (comma separated)</label><input id="tp" value={f.topics} onChange={set('topics')} /></div>
          <div><label className="label" htmlFor="tg">Tags (comma separated)</label><input id="tg" value={f.tags} onChange={set('tags')} /></div>
        </div>
        <fieldset className="space-y-3">
          <legend className="mb-1 font-medium">Test cases</legend>
          <p className="text-sm text-mute">Samples are shown to everyone and used by Run. Other tests stay hidden and are used by Submit. Output is compared ignoring trailing whitespace.</p>
          {f.testCases.map((t, i) => (
            <div key={i} className="card space-y-3 p-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div><label className="label">Input</label><textarea rows={3} className="font-mono" value={t.input} onChange={(e) => setTc(i, { input: e.target.value })} /></div>
                <div><label className="label">Expected output</label><textarea rows={3} required className="font-mono" value={t.expectedOutput} onChange={(e) => setTc(i, { expectedOutput: e.target.value })} /></div>
              </div>
              <div className="flex items-center gap-4 text-sm">
                <label className="flex items-center gap-2"><input type="checkbox" className="!w-auto" checked={t.isSample} onChange={(e) => setTc(i, { isSample: e.target.checked })} />Show as sample</label>
                {f.testCases.length > 1 && <button type="button" className="btn btn-danger ml-auto" onClick={() => setF({ ...f, testCases: f.testCases.filter((_, j) => j !== i) })}>Remove</button>}
              </div>
            </div>
          ))}
          <button type="button" className="btn" onClick={() => setF({ ...f, testCases: [...f.testCases, { input: '', expectedOutput: '', isSample: false }] })}>Add test case</button>
        </fieldset>
        {error && <p role="alert" className="text-bad">{error}</p>}
        <div className="flex gap-3"><button className="btn btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Save problem'}</button><button type="button" className="btn" onClick={() => nav('/admin')}>Cancel</button></div>
      </form>
    </main>
  );
}
