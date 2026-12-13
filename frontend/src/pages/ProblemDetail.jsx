import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import Editor from '@monaco-editor/react';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import { DifficultyBadge, VerdictBadge, fmtDate } from '../components/Badges.jsx';

const Block = ({ label, text }) => (
  <div><div className="text-xs text-mute">{label}</div><pre className="mt-1 overflow-x-auto rounded bg-ink p-2 font-mono text-xs whitespace-pre-wrap">{text || ' '}</pre></div>
);

function Results({ out }) {
  if (!out) return <p className="text-sm text-mute">Run your code against the sample tests, or enter custom input. Submit to judge it on every test.</p>;
  if (out.mode === 'custom')
    return (
      <div className="space-y-3">
        <div className="flex items-center gap-3"><VerdictBadge verdict={out.verdict} /><span className="text-xs text-mute">{out.timeMs} ms</span></div>
        <Block label="Output" text={out.stdout} />
        {out.stderr && <Block label="Error output" text={out.stderr} />}
      </div>
    );
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-3">
        <VerdictBadge verdict={out.verdict} />
        <span className="text-sm text-mute">{out.passed}/{out.total} tests passed · {out.timeMs} ms{out.mode === 'samples' ? ' · samples only, not saved' : ''}</span>
      </div>
      {out.results.map((r) => (
        <details key={r.index} open={r.verdict !== 'Accepted' && r.isSample} className="rounded border border-edge px-3 py-2">
          <summary className="flex cursor-pointer items-center gap-3 text-sm">
            <span>{r.isSample ? `Sample ${r.index}` : `Hidden test ${r.index}`}</span><VerdictBadge verdict={r.verdict} /><span className="text-xs text-mute">{r.timeMs} ms</span>
          </summary>
          {r.isSample ? (
            <div className="mt-2 space-y-2"><Block label="Input" text={r.input} /><Block label="Expected" text={r.expected} /><Block label="Your output" text={r.actual} />{r.stderr && <Block label="Error output" text={r.stderr} />}</div>
          ) : <p className="mt-2 text-xs text-mute">Details of hidden tests are not shown.</p>}
        </details>
      ))}
    </div>
  );
}

export default function ProblemDetail() {
  const { slug, problemSlug } = useParams();
  const contestSlug = slug && problemSlug ? slug : null;
  const problemRouteSlug = problemSlug || slug;
  const { user } = useAuth();
  const [problem, setProblem] = useState(null);
  const [languages, setLanguages] = useState([]);
  const [lang, setLang] = useState('python');
  const [code, setCode] = useState('');
  const [tab, setTab] = useState('description');
  const [custom, setCustom] = useState('');
  const [useCustom, setUseCustom] = useState(false);
  const [out, setOut] = useState(null);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [subs, setSubs] = useState([]);

  useEffect(() => {
    setProblem(null); setOut(null); setError('');
    const problemRequest = contestSlug
      ? api(`/contests/${contestSlug}/problems/${problemRouteSlug}`).then((d) => setProblem(d.problem)).catch((e) => setError(e.message))
      : api(`/problems/${problemRouteSlug}`).then(setProblem).catch((e) => setError(e.message));
    api('/problems/languages').then(setLanguages).catch(() => {});
  }, [contestSlug, problemRouteSlug]);

  const draftKey = `draft:${contestSlug ? `contest:${contestSlug}:` : ''}${problemRouteSlug}:${lang}`;
  useEffect(() => {
    const l = languages.find((x) => x.id === lang);
    if (l) setCode(localStorage.getItem(draftKey) ?? l.starter);
  }, [languages, lang, draftKey]);
  const onCode = (v) => { setCode(v ?? ''); localStorage.setItem(draftKey, v ?? ''); };

  const loadSubs = () => user && api(`/submissions?problem=${problemRouteSlug}`).then(setSubs).catch(() => {});
  useEffect(() => { if (tab === 'submissions') loadSubs(); }, [tab, user, problemRouteSlug]);

  async function act(kind) {
    setBusy(kind); setError('');
    try {
      const body = { code, language: lang };
      if (kind === 'run' && useCustom && custom.length) body.input = custom;
      const endpoint = contestSlug
        ? `/contests/${contestSlug}/problems/${problemRouteSlug}/submit`
        : `/problems/${problemRouteSlug}/${kind}`;
      const d = await api(endpoint, { method: 'POST', body });
      setOut(d.mode ? d : { mode: 'submit', ...d });
      if (kind === 'submit') loadSubs();
    } catch (e) { setError(e.message); } finally { setBusy(''); }
  }

  async function openSub(id) {
    try { const s = await api(`/submissions/${id}`); setLang(s.language); setCode(s.code); setTab('description'); } catch (e) { setError(e.message); }
  }

  if (error && !problem) return <p className="p-8 text-bad">{error}</p>;
  if (!problem) return <p className="p-8 text-mute">Loading…</p>;
  const current = languages.find((l) => l.id === lang);

  return (
    <main className="mx-auto grid max-w-[1500px] gap-4 px-3 py-3 sm:px-4 lg:grid-cols-2 lg:py-4">
      <section className="card flex min-h-[32rem] flex-col overflow-hidden lg:h-[calc(100vh-6.75rem)] lg:min-h-0">
        <div className="flex gap-1 border-b border-edge p-2">
          {['description', 'submissions'].map((t) => (
            <button key={t} onClick={() => setTab(t)} className={`rounded-md px-3 py-1.5 text-sm capitalize ${tab === t ? 'bg-raised' : 'text-mute hover:text-fg'}`}>{t}</button>
          ))}
        </div>
        <div className="flex-1 overflow-y-auto p-5">
          {tab === 'description' ? (
            <>
              <p className="eyebrow">Problem statement</p>
              <h1 className="mt-1 text-2xl font-bold">{problem.title}</h1>
              <div className="mt-3 flex flex-wrap items-center gap-2 text-sm text-mute"><DifficultyBadge level={problem.difficulty} /><span className="rounded-md border border-edge px-2.5 py-1">{problem.timeLimitMs} ms</span><span className="rounded-md border border-edge px-2.5 py-1">{problem.memoryLimitMb} MB</span></div>
              <p className="mt-5 max-w-prose whitespace-pre-wrap leading-7 text-[#c8d2e2]">{problem.description}</p>
              <div className="mt-6 space-y-4">
                {problem.samples.map((s, i) => (
                  <div key={i} className="space-y-2"><div className="text-sm font-medium">Example {i + 1}</div><Block label="Input" text={s.input} /><Block label="Output" text={s.expectedOutput} /></div>
                ))}
              </div>
            </>
          ) : !user ? (
            <p className="text-mute"><Link className="text-gold" to="/login" state={{ from: contestSlug ? `/contests/${contestSlug}/problems/${problemRouteSlug}` : `/problems/${problemRouteSlug}` }}>Sign in</Link> to see your submissions.</p>
          ) : subs.length === 0 ? <p className="text-mute">No submissions yet for this problem.</p> : (
            <div className="table-scroll"><table className="w-full min-w-[520px] text-sm"><tbody>
              {subs.map((s) => (
                <tr key={s._id} className="border-b border-edge">
                  <td className="py-2"><VerdictBadge verdict={s.verdict} /></td>
                  <td className="text-mute">{s.passed}/{s.total}</td><td className="text-mute">{s.timeMs} ms</td><td className="text-mute">{fmtDate(s.createdAt)}</td>
                  <td className="text-right"><button className="text-gold" onClick={() => openSub(s._id)}>Load code</button></td>
                </tr>
              ))}
            </tbody></table></div>
          )}
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <select aria-label="Language" className="!w-full sm:!w-48" value={lang} onChange={(e) => setLang(e.target.value)}>
            {languages.map((l) => <option key={l.id} value={l.id}>{l.label}</option>)}
          </select>
          <label className="ml-auto flex items-center gap-2 text-sm text-mute"><input type="checkbox" className="!w-auto" checked={useCustom} onChange={(e) => setUseCustom(e.target.checked)} />Custom input</label>
        </div>
        <div className="card h-[26rem] overflow-hidden">
          <Editor height="100%" theme="vs-dark" language={current?.monaco || 'python'} value={code} onChange={onCode} options={{ minimap: { enabled: false }, fontSize: 14, fontFamily: 'IBM Plex Mono, monospace', scrollBeyondLastLine: false, automaticLayout: true }} />
        </div>
        {useCustom && <textarea aria-label="Custom input" rows={3} className="font-mono" placeholder="Standard input for a single run" value={custom} onChange={(e) => setCustom(e.target.value)} />}
        {user ? (
          <div className="flex gap-3">
            {!contestSlug && <button className="btn" disabled={!!busy} onClick={() => act('run')}>{busy === 'run' ? 'Running…' : 'Run'}</button>}
            <button className="btn btn-primary" disabled={!!busy} onClick={() => act('submit')}>{busy === 'submit' ? 'Judging…' : 'Submit'}</button>
          </div>
        ) : <p className="text-sm text-mute"><Link className="text-gold" to="/login" state={{ from: contestSlug ? `/contests/${contestSlug}/problems/${problemRouteSlug}` : `/problems/${problemRouteSlug}` }}>Sign in</Link> to run and submit code.</p>}
        {error && <p role="alert" className="text-sm text-bad">{error}</p>}
        <div className="card min-h-32 p-4"><Results out={out} /></div>
      </section>
    </main>
  );
}
