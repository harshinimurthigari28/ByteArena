import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';

const statusStyle = {
  Live: 'border-ok/30 bg-ok/10 text-ok',
  Upcoming: 'border-warn/30 bg-warn/10 text-warn',
  Ended: 'border-mute/30 bg-panel text-mute',
};

function formatDuration(startAt, endAt) {
  const minutes = Math.max(0, Math.round((new Date(endAt) - new Date(startAt)) / 60000));
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;
  if (hours && remainingMinutes) return `${hours}h ${remainingMinutes}m`;
  if (hours) return `${hours}h`;
  return `${remainingMinutes}m`;
}

export default function Contests() {
  const [contests, setContests] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api('/contests').then(setContests).catch((e) => setError(e.message));
  }, []);

  return (
    <main className="page-shell">
      <section className="mb-6 rounded-2xl border border-edge bg-gradient-to-r from-panel to-raised/30 px-5 py-7 sm:px-8">
        <p className="eyebrow">Competitive calendar</p>
        <h1 className="mt-2 text-2xl font-bold sm:text-3xl">Contests</h1>
        <p className="mt-2 max-w-xl text-sm text-mute">Register, solve timed problems, and compete on the live leaderboard.</p>
      </section>
      {error && <p className="text-bad">{error}</p>}
      {!contests && !error && <p className="text-mute">Loading contests…</p>}
      {contests?.length === 0 && <div className="card p-6 text-mute">No contests scheduled.</div>}
      {contests?.length > 0 && (
        <div className="grid gap-4 lg:grid-cols-2">
          {contests.map((contest) => (
            <Link key={contest.id} to={`/contests/${contest.slug}`} className="card block p-5 transition-colors hover:border-gold/30">
              <div className="flex items-start justify-between gap-3">
                <h2 className="font-semibold">{contest.title}</h2>
                <span className={`rounded-full border px-2.5 py-1 text-xs font-semibold ${statusStyle[contest.status]}`}>{contest.status}</span>
              </div>
              <p className="mt-3 line-clamp-2 text-sm leading-6 text-mute">{contest.description}</p>
              <div className="mt-5 flex flex-wrap gap-4 text-xs text-mute">
                <span>{contest.problemCount} problems</span>
                <span>{contest.participantCount} registered</span>
                <span>{formatDuration(contest.startAt, contest.endAt)}</span>
                <span>{new Date(contest.startAt).toLocaleString()} – {new Date(contest.endAt).toLocaleString()}</span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </main>
  );
}
