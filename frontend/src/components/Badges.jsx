const diff = { Easy: 'border-ok/25 bg-ok/10 text-ok', Medium: 'border-warn/25 bg-warn/10 text-warn', Hard: 'border-bad/25 bg-bad/10 text-bad' };
export const DifficultyBadge = ({ level }) => <span className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-semibold ${diff[level] || 'border-edge text-mute'}`}>{level}</span>;

export function VerdictBadge({ verdict }) {
  const color = verdict === 'Accepted' || verdict === 'Completed' ? 'bg-ok/15 text-ok' : verdict === 'Internal Error' ? 'bg-warn/15 text-warn' : 'bg-bad/15 text-bad';
  return <span className={`inline-block rounded px-2 py-0.5 text-xs font-medium ${color}`}>{verdict}</span>;
}

export const fmtDate = (d) => new Date(d).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
