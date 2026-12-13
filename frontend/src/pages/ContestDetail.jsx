import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';

export default function ContestDetail() {
  const { slug } = useParams();
  const { user } = useAuth();
  const [contest, setContest] = useState(null);
  const [leaderboard, setLeaderboard] = useState(null);
  const [registered, setRegistered] = useState(false);
  const [error, setError] = useState('');

  const load = () => {
    api(`/contests/${slug}`).then(setContest).catch((e) => setError(e.message));
    api(`/contests/${slug}/leaderboard`).then(setLeaderboard).catch((e) => setError(e.message));
  };
  useEffect(() => { load(); const timer = setInterval(load, 10000); return () => clearInterval(timer); }, [slug]);

  async function register() {
    if (!user) return;
    try {
      const data = await api(`/contests/${slug}/register`, { method: 'POST', body: {} });
      setRegistered(data.registered);
      load();
    } catch (e) { setError(e.message); }
  }

  if (error && !contest) return <p className="p-8 text-bad">{error}</p>;
  if (!contest) return <p className="p-8 text-mute">Loading contest…</p>;

  const target = contest.status === 'Upcoming' ? new Date(contest.startAt) : new Date(contest.endAt);
  const seconds = Math.max(0, Math.floor((target - new Date()) / 1000));
  const countdown = `${Math.floor(seconds / 3600).toString().padStart(2, '0')}:${Math.floor((seconds % 3600) / 60).toString().padStart(2, '0')}:${(seconds % 60).toString().padStart(2, '0')}`;

  return (
    <main className="page-shell space-y-6">
      <section className="card p-5 sm:p-7">
        <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-start">
          <div><p className="eyebrow">{contest.status} contest</p><h1 className="mt-2 text-2xl font-bold sm:text-3xl">{contest.title}</h1><p className="mt-3 max-w-3xl text-sm leading-6 text-mute">{contest.description}</p></div>
          {contest.status !== 'Ended' && <div className="min-w-44 rounded-xl border border-edge bg-ink px-4 py-3 text-center"><div className="text-xs text-mute">{contest.status === 'Upcoming' ? 'Starts in' : 'Time remaining'}</div><div className="mt-1 font-mono text-xl text-gold">{countdown}</div></div>}
        </div>
        <div className="mt-5 flex flex-wrap items-center gap-3 text-sm text-mute">
          <span>{new Date(contest.startAt).toLocaleString()} – {new Date(contest.endAt).toLocaleString()}</span>
          {user && contest.status !== 'Ended' && <button className="btn btn-primary ml-auto" onClick={register}>{registered ? 'Registered' : 'Register'}</button>}
          {!user && contest.status !== 'Ended' && <Link className="btn btn-primary ml-auto" to="/login" state={{ from: `/contests/${slug}` }}>Sign in to register</Link>}
        </div>
      </section>
      <div className="grid gap-6 lg:grid-cols-[1fr_420px]">
        <section className="card overflow-hidden">
          <div className="border-b border-edge px-5 py-4"><h2 className="font-semibold">Problems</h2></div>
          {contest.problems.map((problem) => (
            <Link key={problem.id} to={`/contests/${slug}/problems/${problem.slug}`} className="grid grid-cols-[40px_1fr_auto] items-center gap-3 border-b border-edge px-5 py-4 last:border-0 hover:bg-raised/50">
              <span className="font-mono text-gold">{problem.letter}</span><div><div className="font-semibold">{problem.title}</div><div className="mt-1 text-xs text-mute">{problem.difficulty}</div></div><span className="rounded-full border border-gold/20 bg-gold/10 px-2.5 py-1 text-xs font-semibold text-gold">{problem.points} pts</span>
            </Link>
          ))}
        </section>
        <section className="card overflow-hidden">
          <div className="border-b border-edge px-5 py-4"><h2 className="font-semibold">Live leaderboard</h2></div>
          <div className="table-scroll">
            <table className="w-full min-w-[380px] text-sm"><thead><tr className="border-b border-edge text-xs text-mute"><th className="px-4 py-3 text-left">Rank</th><th className="text-left">User</th><th>Score</th><th className="pr-4 text-right">Penalty</th></tr></thead><tbody>
              {leaderboard?.leaderboard.map((row) => (
                <tr key={row.username} className="border-b border-edge last:border-0"><td className="px-4 py-3 font-mono text-gold">{row.rank}</td><td className="py-3 font-medium">{row.username}</td><td className="text-center">{row.score}</td><td className="pr-4 text-right text-mute">{row.penalty}</td></tr>
              ))}
              {leaderboard?.leaderboard.length === 0 && <tr><td colSpan={4} className="p-5 text-center text-mute">No registered participants yet.</td></tr>}
            </tbody></table>
          </div>
        </section>
      </div>
    </main>
  );
}
