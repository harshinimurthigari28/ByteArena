import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';

export default function StudyPlans() {
  const { user } = useAuth();
  const [plans, setPlans] = useState(null);
  const [progress, setProgress] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api('/study-plans').then(setPlans).catch((e) => setError(e.message));
    if (user) api('/study-plans/progress/me').then(setProgress).catch(() => {});
  }, [user]);

  const progressFor = (topic) => progress?.topics.find((item) => item.topic === topic);

  return (
    <main className="page-shell">
      <section className="mb-6 rounded-2xl border border-edge bg-gradient-to-r from-panel to-raised/30 px-5 py-7 sm:px-8">
        <p className="eyebrow">Structured learning</p>
        <h1 className="mt-2 text-2xl font-bold sm:text-3xl">DSA study plans</h1>
        <p className="mt-2 max-w-2xl text-sm text-mute">Practice topic-wise problem sets, from foundations to advanced algorithms.</p>
        {progress && (
          <div className="mt-5 max-w-xl">
            <div className="mb-2 flex justify-between text-sm"><span className="text-mute">Overall learning progress</span><strong>{progress.overall.solved}/{progress.overall.total} · {progress.overall.percent}%</strong></div>
            <div className="h-2 overflow-hidden rounded-full bg-ink"><div className="h-2 rounded-full bg-gold" style={{ width: `${progress.overall.percent}%` }} /></div>
          </div>
        )}
      </section>
      {error && <p className="text-bad">{error}</p>}
      {!plans && !error && <p className="text-mute">Loading study plans…</p>}
      {plans?.length === 0 && <div className="card p-6 text-mute">No study plans are available yet.</div>}
      {plans && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {plans.map((plan) => {
            const slug = plan.topic.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
            const topicProgress = progressFor(plan.topic);
            const percent = topicProgress?.percent || 0;
            return (
              <Link key={plan.topic} to={`/study-plans/${slug}`} className="card block p-5 transition-colors hover:border-gold/30">
                <div className="flex items-start justify-between gap-3"><h2 className="font-semibold">{plan.topic}</h2><span className="text-xs text-mute">{plan.total} problems</span></div>
                <div className="mt-4 flex flex-wrap gap-2 text-xs">
                  <span className="rounded-full border border-ok/20 bg-ok/10 px-2.5 py-1 text-ok">{plan.difficulty.Easy} Easy</span>
                  <span className="rounded-full border border-warn/20 bg-warn/10 px-2.5 py-1 text-warn">{plan.difficulty.Medium} Medium</span>
                  <span className="rounded-full border border-bad/20 bg-bad/10 px-2.5 py-1 text-bad">{plan.difficulty.Hard} Hard</span>
                </div>
                {topicProgress && (
                  <div className="mt-5">
                    <div className="mb-2 flex justify-between text-xs text-mute"><span>Progress</span><span>{topicProgress.solved}/{topicProgress.total} · {percent}%</span></div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-ink"><div className="h-1.5 rounded-full bg-gold" style={{ width: `${percent}%` }} /></div>
                  </div>
                )}
              </Link>
            );
          })}
        </div>
      )}
    </main>
  );
}
