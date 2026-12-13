import { spawn } from 'node:child_process';
import { languages } from './languages/index.js';
import { runInSandbox } from './sandbox.js';
import { config } from '../config.js';

// Simple in-process concurrency limiter (no persistent queue; see README limitations).
let active = 0;
const waiting = [];
const acquire = () => (active < config.maxConcurrentJudge ? (active++, Promise.resolve()) : new Promise((r) => waiting.push(r)));
const release = () => { const next = waiting.shift(); if (next) next(); else active--; };
async function exec(opts) {
  await acquire();
  try { return await runInSandbox(opts); } finally { release(); }
}

const normalize = (s) => s.replace(/\r\n/g, '\n').split('\n').map((l) => l.trimEnd()).join('\n').trimEnd();

function failure(r) {
  if (r.spawnError || r.exitCode === 125) return 'Internal Error';
  if (r.timedOut) return 'Time Limit Exceeded';
  if (r.truncated) return 'Output Limit Exceeded';
  if (r.exitCode === 137) return 'Memory Limit Exceeded';
  if (r.exitCode !== 0) return 'Runtime Error';
  return null;
}

export const getLanguage = (id) => languages[id];

// Judge code against test cases. Stops at the first failing test.
export async function judgeTests({ language, code, tests, timeLimitMs, memoryLimitMb }) {
  const lang = languages[language];
  const results = [];
  let verdict = 'Accepted', maxTime = 0;
  for (let i = 0; i < tests.length; i++) {
    const t = tests[i];
    const r = await exec({ lang, code, stdin: t.input, timeLimitMs, memoryMb: memoryLimitMb });
    const f = failure(r);
    const v = f || (normalize(r.stdout) === normalize(t.expectedOutput) ? 'Accepted' : 'Wrong Answer');
    maxTime = Math.max(maxTime, r.timeMs);
    const item = { index: i + 1, verdict: v, timeMs: r.timeMs, isSample: !!t.isSample };
    if (v === 'Internal Error') item.stderr = r.spawnError || r.stderr;
    else if (t.isSample) Object.assign(item, { input: t.input, expected: t.expectedOutput, actual: r.stdout.slice(0, 2000), stderr: r.stderr });
    results.push(item);
    if (v !== 'Accepted') { verdict = v; break; }
  }
  return { verdict, results, passed: results.filter((r) => r.verdict === 'Accepted').length, total: tests.length, timeMs: maxTime };
}

// Run once with custom stdin and return raw output (no comparison).
export async function runCustom({ language, code, input, timeLimitMs, memoryLimitMb }) {
  const r = await exec({ lang: languages[language], code, stdin: input, timeLimitMs, memoryMb: memoryLimitMb });
  const f = failure(r);
  return { verdict: f || 'Completed', stdout: r.stdout, stderr: r.spawnError || r.stderr, timeMs: r.timeMs };
}

export async function checkDocker() {
  for (const lang of Object.values(languages)) {
    await new Promise((resolve) => {
      const p = spawn('docker', ['image', 'inspect', lang.image], { stdio: 'ignore' });
      p.on('error', () => { console.warn('[judge] WARNING: `docker` not found. Running code will fail.'); resolve(); });
      p.on('close', (c) => { if (c !== 0) console.warn(`[judge] WARNING: image ${lang.image} missing or Docker not running. Run: docker pull ${lang.image}`); resolve(); });
    });
  }
}
