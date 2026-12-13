import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../api.js';

const toLocal = (value) => value ? new Date(value).toISOString().slice(0, 16) : '';

const blank = { title: '', description: '', startAt: '', endAt: '', problemIds: [], points: [] };

export default function ContestForm({ newContest = false }) {
  const { id } = useParams();
  const nav = useNavigate();
  const [contests, setContests] = useState(null);
  const [problems, setProblems] = useState([]);
  const [form, setForm] = useState(blank);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const isForm = newContest || !!id;

  useEffect(() => {
    api('/admin/problems').then(setProblems).catch((e) => setError(e.message));
  }, []);

  useEffect(() => {
    if (!isForm) {
      api('/admin/contests').then(setContests).catch((e) => setError(e.message));
      return;
    }
    if (id) {
      api('/admin/contests').then((items) => {
        const contest = items.find((c) => c._id === id);
        if (!contest) throw new Error('Contest not found');
        setForm({
          title: contest.title,
          description: contest.description,
          startAt: toLocal(contest.startAt),
          endAt: toLocal(contest.endAt),
          problemIds: contest.problems.map((p) => String(p.problem._id || p.problem)),
          points: contest.problems.map((p) => p.points),
        });
      }).catch((e) => setError(e.message));
    }
  }, [id, isForm]);

  const set = (key) => (event) => setForm({ ...form, [key]: event.target.value });

  function toggleProblem(problemId) {
    const index = form.problemIds.indexOf(problemId);
    if (index >= 0) {
      setForm({
        ...form,
        problemIds: form.problemIds.filter((id) => id !== problemId),
        points: form.points.filter((_, i) => i !== index),
      });
    } else {
      setForm({ ...form, problemIds: [...form.problemIds, problemId], points: [...form.points, 100] });
    }
  }

  async function remove(contest) {
    if (!window.confirm(`Delete “${contest.title}”?`)) return;
    try { await api(`/admin/contests/${contest._id}`, { method: 'DELETE' }); setContests((items) => items.filter((c) => c._id !== contest._id)); } catch (e) { setError(e.message); }
  }

  async function submit(event) {
    event.preventDefault();
    setBusy(true); setError('');
    const body = { ...form, startAt: new Date(form.startAt).toISOString(), endAt: new Date(form.endAt).toISOString() };
    try {
      await api(id ? `/admin/contests/${id}` : '/admin/contests', { method: id ? 'PUT' : 'POST', body });
      nav('/admin/contests');
    } catch (e) { setError(e.message); } finally { setBusy(false); }
  }

  if (!isForm) return (
    <main className="page-shell">
      <div className="mb-6 flex items-center"><div><p className="eyebrow">Administration</p><h1 className="mt-1 text-2xl font-bold">Manage contests</h1></div><Link to="/admin/contests/new" className="btn btn-primary ml-auto">＋ New contest</Link></div>
      {error && <p className="mb-3 text-bad">{error}</p>}
      {!contests ? <p className="text-mute">Loading…</p> : contests.length === 0 ? <p className="card p-5 text-mute">No contests yet.</p> : (
        <div className="card divide-y divide-edge">{contests.map((contest) => (
          <div key={contest._id} className="grid gap-3 px-4 py-4 sm:grid-cols-[1fr_220px_auto] sm:items-center">
            <Link to={`/contests/${contest.slug}`} className="font-semibold hover:text-gold">{contest.title}</Link>
            <span className="text-sm text-mute">{new Date(contest.startAt).toLocaleString()}</span>
            <div className="flex gap-2"><Link to={`/admin/contests/${contest._id}`} className="btn">Edit</Link><button className="btn btn-danger" onClick={() => remove(contest)}>Delete</button></div>
          </div>
        ))}</div>
      )}
    </main>
  );

  return (
    <main className="page-shell max-w-4xl">
      <p className="eyebrow">Contest editor</p>
      <h1 className="mb-6 mt-1 text-2xl font-bold">{id ? 'Edit contest' : 'Create contest'}</h1>
      <form onSubmit={submit} className="card space-y-5 p-4 sm:p-6">
        <div><label className="label" htmlFor="ct">Title</label><input id="ct" required value={form.title} onChange={set('title')} /></div>
        <div><label className="label" htmlFor="cd">Description</label><textarea id="cd" required rows={5} value={form.description} onChange={set('description')} /></div>
        <div className="grid gap-4 sm:grid-cols-2"><div><label className="label" htmlFor="cs">Start time</label><input id="cs" type="datetime-local" required value={form.startAt} onChange={set('startAt')} /></div><div><label className="label" htmlFor="ce">End time</label><input id="ce" type="datetime-local" required value={form.endAt} onChange={set('endAt')} /></div></div>
        <fieldset className="space-y-3"><legend className="font-medium">Contest problems</legend><p className="text-sm text-mute">Choose problems and assign points.</p>
          <div className="max-h-72 space-y-2 overflow-y-auto">
            {problems.map((problem) => {
              const index = form.problemIds.indexOf(String(problem._id));
              return (
                <div key={problem._id} className="grid gap-3 rounded-lg border border-edge p-3 sm:grid-cols-[auto_1fr_120px] sm:items-center">
                  <input type="checkbox" className="!w-auto" checked={index >= 0} onChange={() => toggleProblem(String(problem._id))} />
                  <div><div className="font-medium">{problem.title}</div><div className="text-xs text-mute">{problem.difficulty}</div></div>
                  {index >= 0 && <div><label className="label">Points</label><input type="number" min={1} max={10000} value={form.points[index] || 100} onChange={(event) => setForm({ ...form, points: form.points.map((v, i) => i === index ? Number(event.target.value) : v) })} /></div>}
                </div>
              );
            })}
          </div>
        </fieldset>
        {error && <p role="alert" className="text-bad">{error}</p>}
        <div className="flex gap-3"><button className="btn btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Save contest'}</button><button type="button" className="btn" onClick={() => nav('/admin/contests')}>Cancel</button></div>
      </form>
    </main>
  );
}
