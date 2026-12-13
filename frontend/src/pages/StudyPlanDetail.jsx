import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import { DifficultyBadge } from '../components/Badges.jsx';

export default function StudyPlanDetail() {
  const { slug } = useParams();
  const { user } = useAuth();
  const [plan, setPlan] = useState(null);
  const [solved, setSolved] = useState(new Set());
  const [error, setError] = useState('');

  useEffect(() => {
    api(`/study-plans/${slug}`).then(setPlan).catch((e) => setError(e.message));
  }, [slug]);

  useEffect(() => {
    if (user) api('/stats/me').then((data) => setSolved(new Set(data.solvedSlugs))).catch(() => {});
    else setSolved(new Set());
  }, [user]);

  if (error && !plan) return <p className="p-8 text-bad">{error}</p>;
  if (!plan) return <p className="p-8 text-mute">Loading study plan…</p>;
  const solvedCount = plan.problems.filter((problem) => solved.has(problem.slug)).length;
  const percent = plan.total ? Math.round((solvedCount / plan.total) * 100) : 0;

  return (
    <main className="page-shell">
      <section className="mb-6 rounded-2xl border border-edge bg-gradient-to-r from-panel to-raised/30 px-5 py-7 sm:px-8">
        <p className="eyebrow">Study plan</p>
        <h1 className="mt-2 text-2xl font-bold sm:text-3xl">{plan.topic}</h1>
        <p className="mt-2 text-sm text-mute">{plan.total} curated problems across Easy, Medium, and Hard levels.</p>
        {user && (
          <div className="mt-5 max-w-xl">
            <div className="mb-2 flex justify-between text-sm"><span className="text-mute">Completion</span><strong>{solvedCount}/{plan.total} · {percent}%</strong></div>
            <div className="h-2 overflow-hidden rounded-full bg-ink"><div className="h-2 rounded-full bg-gold" style={{ width: `${percent}%` }} /></div>
          </div>
        )}
      </section>
      <div className="card overflow-hidden">
        <div className="hidden grid-cols-[28px_1fr_180px_110px] gap-4 border-b border-edge px-5 py-3 text-xs font-semibold uppercase tracking-wider text-mute sm:grid"><span></span><span>Problem</span><span>Tags</span><span>Difficulty</span></div>
        <div className="divide-y divide-edge">
          {plan.problems.map((problem) => (
            <Link key={problem._id || problem.id} to={`/problems/${problem.slug}`} className="grid gap-3 px-4 py-4 transition-colors hover:bg-raised/60 sm:grid-cols-[28px_1fr_180px_110px] sm:items-center sm:gap-4 sm:px-5">
              <span className={`grid h-6 w-6 place-items-center rounded-full border text-xs ${solved.has(problem.slug) ? 'border-ok/30 bg-ok/10 text-ok' : 'border-edge text-transparent'}`}>✓</span>
              <span className="font-semibold text-fg">{problem.title}</span>
              <span className="flex flex-wrap gap-1.5 text-xs text-mute">{(problem.tags || []).map((tag) => <span key={tag} className="rounded-md border border-edge px-2 py-1">{tag}</span>)}</span>
              <DifficultyBadge level={problem.difficulty} />
            </Link>
          ))}
        </div>
      </div>
    </main>
  );
}
