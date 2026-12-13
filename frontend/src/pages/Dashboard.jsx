import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import { VerdictBadge, fmtDate } from '../components/Badges.jsx';

const Stat = ({ label, value }) => <div className="card p-4"><div className="text-2xl font-semibold">{value}</div><div className="text-sm text-mute">{label}</div></div>;
const bar = { Easy: 'bg-ok', Medium: 'bg-warn', Hard: 'bg-bad' };

export default function Dashboard() {
  const { user } = useAuth();
  const [s, setS] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => { api('/stats/me').then(setS).catch((e) => setError(e.message)); }, []);
  if (error) return <p className="p-8 text-bad">{error}</p>;
  if (!s) return <p className="p-8 text-mute">Loading…</p>;
  return (
    <main className="page-shell space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3"><div><p className="eyebrow">Overview</p><h1 className="mt-1 text-2xl font-bold sm:text-3xl">{user.username}’s dashboard</h1></div><Link to="/study-plans" className="btn">Study plans</Link></div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Problems solved" value={s.solved} /><Stat label="Submissions" value={s.totalSubmissions} />
        <Stat label="Accepted" value={s.accepted} /><Stat label="Acceptance rate" value={`${s.acceptanceRate}%`} />
      </div>
      <div className="grid gap-6 lg:grid-cols-[280px_1fr]">
        <section className="card space-y-4 p-5">
          <h2 className="font-semibold">Progress by difficulty</h2>
          {Object.entries(s.byDifficulty).map(([k, v]) => (
            <div key={k} className="space-y-2 text-sm">
              <div className="flex items-center justify-between"><span>{k}</span><span className="text-mute">{v.solved}/{v.total}</span></div>
              <div className="h-2 overflow-hidden rounded-full bg-ink"><div className={`h-2 rounded-full ${bar[k]}`} style={{ width: v.total ? `${(v.solved / v.total) * 100}%` : 0 }} /></div>
            </div>
          ))}
        </section>
        <section className="card overflow-hidden">
          <div className="border-b border-edge px-5 py-4"><h2 className="font-semibold">Recent submissions</h2></div>
        {s.recent.length === 0 ? <p className="p-5 text-mute">Nothing yet. <Link className="text-gold" to="/">Pick a problem</Link> and submit a solution.</p> : (
          <div className="table-scroll"><table className="w-full min-w-[700px] text-sm">
            <thead>
              <tr className="border-b border-edge text-xs uppercase tracking-wider text-mute">
                <th className="px-5 py-3 text-left">Problem</th>
                <th className="px-4 py-3 text-left">Verdict</th>
                <th className="px-4 py-3 text-right">Tests</th>
                <th className="px-4 py-3 text-left">Language</th>
                <th className="px-5 py-3 text-right">Submitted</th>
              </tr>
            </thead>
            <tbody>
            {s.recent.map((r) => (
              <tr key={r._id} className="border-b border-edge last:border-0 hover:bg-raised/40">
                <td className="px-5 py-4 font-medium">{r.problem ? <Link className="text-gold hover:underline" to={`/problems/${r.problem.slug}`}>{r.problem.title}</Link> : <span className="text-mute">Deleted problem</span>}</td>
                <td className="px-4 py-4"><VerdictBadge verdict={r.verdict} /></td>
                <td className="whitespace-nowrap px-4 py-4 text-right tabular-nums text-mute">{r.passed}/{r.total}</td>
                <td className="px-4 py-4 text-mute">{r.language}</td>
                <td className="whitespace-nowrap px-5 py-4 text-right text-mute">{fmtDate(r.createdAt)}</td>
              </tr>
            ))}
            </tbody>
          </table></div>
        )}
        </section>
      </div>
    </main>
  );
}
