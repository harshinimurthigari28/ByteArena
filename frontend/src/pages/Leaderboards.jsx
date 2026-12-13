import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';

export default function Leaderboards() {
  const [scope, setScope] = useState('global');
  const [globalData, setGlobalData] = useState(null);
  const [weeklyData, setWeeklyData] = useState(null);
  const [contests, setContests] = useState(null);
  const [contestData, setContestData] = useState(null);
  const [contestSlug, setContestSlug] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    api('/leaderboards/global').then(setGlobalData).catch((e) => setError(e.message));
    api('/leaderboards/weekly').then(setWeeklyData).catch((e) => setError(e.message));
    api('/leaderboards/contests').then((items) => {
      setContests(items);
      if (items.length) setContestSlug(items[0].slug);
    }).catch((e) => setError(e.message));
  }, []);

  useEffect(() => {
    if (scope !== 'contest' || !contestSlug) return;
    api(`/leaderboards/contest/${contestSlug}`).then(setContestData).catch((e) => setError(e.message));
  }, [scope, contestSlug]);

  const data = scope === 'global' ? globalData : scope === 'weekly' ? weeklyData : contestData;

  return (
    <main className="page-shell">
      <section className="mb-6 rounded-2xl border border-edge bg-gradient-to-r from-panel to-raised/30 px-5 py-7 sm:px-8">
        <p className="eyebrow">Rankings</p>
        <h1 className="mt-2 text-2xl font-bold sm:text-3xl">Leaderboards</h1>
        <p className="mt-2 text-sm text-mute">Rankings are calculated from real accepted submissions and contest results.</p>
      </section>
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="flex rounded-lg border border-edge bg-panel p-1">
          {[
            ['global', 'Global'],
            ['weekly', 'Weekly'],
            ['contest', 'Contest'],
          ].map(([value, label]) => (
            <button key={value} className={`flex-1 rounded-md px-4 py-2 text-sm font-medium sm:flex-none ${scope === value ? 'bg-raised text-fg' : 'text-mute hover:text-fg'}`} onClick={() => setScope(value)}>{label}</button>
          ))}
        </div>
        {scope === 'contest' && (
          <select aria-label="Contest leaderboard" className="sm:ml-auto sm:!w-72" value={contestSlug} onChange={(e) => setContestSlug(e.target.value)}>
            {contests?.map((contest) => <option key={contest.slug} value={contest.slug}>{contest.title}</option>)}
          </select>
        )}
      </div>
      {error && <p className="mb-3 text-bad">{error}</p>}
      {!data && !error && <p className="text-mute">Loading leaderboard…</p>}
      {scope === 'contest' && contests?.length === 0 && <div className="card p-6 text-mute">No completed contests yet.</div>}
      {data && (
        <section className="card overflow-hidden">
          <div className="border-b border-edge px-5 py-4">
            <p className="text-sm leading-6 text-mute">{data.rules}</p>
          </div>
          <div className="table-scroll">
            <table className={`w-full table-fixed text-sm ${scope === 'contest' ? 'min-w-[680px]' : 'min-w-[560px]'}`}>
              <colgroup>
                {scope === 'contest' ? (
                  <>
                    <col className="w-[12%]" /><col className="w-[34%]" /><col className="w-[14%]" /><col className="w-[20%]" /><col className="w-[20%]" />
                  </>
                ) : (
                  <>
                    <col className="w-[15%]" /><col className="w-[40%]" /><col className="w-[17%]" /><col className="w-[28%]" />
                  </>
                )}
              </colgroup>
              <thead>
                <tr className="border-b border-edge text-xs uppercase tracking-wider text-mute">
                  <th className="px-4 py-3 text-left sm:px-5">Rank</th>
                  <th className="px-2 py-3 text-left">User</th>
                  <th className="px-2 py-3 text-right">Solved</th>
                  <th className="whitespace-nowrap px-4 py-3 text-right sm:px-5">Score</th>
                  {scope === 'contest' && <th className="whitespace-nowrap px-4 py-3 text-right sm:px-5">Penalty</th>}
                </tr>
              </thead>
              <tbody>
                {data.leaderboard?.map((row) => (
                  <tr key={`${row.rank}-${row.username}`} className="border-b border-edge last:border-0 hover:bg-raised/40">
                    <td className="px-4 py-4 font-mono text-gold sm:px-5">{row.rank}</td>
                    <td className="break-words px-2 py-4 font-semibold">{row.username}</td>
                    <td className="px-2 py-4 text-right text-mute">{row.solved}</td>
                    <td className="whitespace-nowrap px-4 py-4 text-right font-semibold tabular-nums text-fg sm:px-5">{row.score}</td>
                    {scope === 'contest' && <td className="whitespace-nowrap px-4 py-4 text-right tabular-nums text-mute sm:px-5">{row.penalty}</td>}
                  </tr>
                ))}
                {data.leaderboard?.length === 0 && <tr><td colSpan={scope === 'contest' ? 5 : 4} className="p-6 text-center text-mute">No qualifying submissions yet.</td></tr>}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </main>
  );
}
