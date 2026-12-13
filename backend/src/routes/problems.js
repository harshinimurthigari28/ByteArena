import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import Problem from '../models/Problem.js';
import Submission from '../models/Submission.js';
import { requireAuth } from '../middleware/auth.js';
import { judgeTests, runCustom, getLanguage } from '../judge/index.js';
import { publicLanguages } from '../judge/languages/index.js';
import { h, bad, escapeRegex } from '../utils.js';

const r = Router();
const MAX_CODE = 50_000, MAX_INPUT = 20_000;
const execLimiter = rateLimit({ windowMs: 60_000, limit: 20, standardHeaders: true, legacyHeaders: false, message: { error: 'Too many runs. Wait a minute and try again.' } });

const view = (p) => ({
  id: p._id, title: p.title, slug: p.slug, description: p.description, difficulty: p.difficulty, topics: p.topics, tags: p.tags,
  timeLimitMs: p.timeLimitMs, memoryLimitMb: p.memoryLimitMb,
  samples: p.testCases.filter((t) => t.isSample).map((t) => ({ input: t.input, expectedOutput: t.expectedOutput })),
});

r.get('/languages', (req, res) => res.json(publicLanguages()));

r.get('/filters', h(async (req, res) => {
  const [topics, tags, difficulties] = await Promise.all([
    Problem.distinct('topics'),
    Problem.distinct('tags'),
    Problem.distinct('difficulty'),
  ]);
  const clean = (values) => [...new Set(values.filter((v) => typeof v === 'string' && v.trim()).map((v) => v.trim()))].sort((a, b) => a.localeCompare(b));
  res.json({ topics: clean(topics), tags: clean(tags), difficulties: clean(difficulties) });
}));

r.get('/', h(async (req, res) => {
  const { difficulty, topic, tag, tags, q, page = '1', limit = '20' } = req.query;
  const f = {};
  if (['Easy', 'Medium', 'Hard'].includes(difficulty)) f.difficulty = difficulty;
  if (typeof q === 'string' && q.trim()) {
    const search = new RegExp(escapeRegex(q.trim()), 'i');
    f.$or = [{ title: search }, { description: search }, { topics: search }, { tags: search }];
  }
  if (typeof topic === 'string' && topic.trim()) {
    const exactTopic = new RegExp(`^${escapeRegex(topic.trim())}$`, 'i');
    f.$and = [{ $or: [{ topics: exactTopic }, { tags: exactTopic }] }];
  }
  const tagValues = typeof tag === 'string' && tag.trim()
    ? [tag.trim()]
    : typeof tags === 'string' ? tags.split(',').map((v) => v.trim()).filter(Boolean) : [];
  if (tagValues.length) f.tags = { $in: tagValues.map((v) => new RegExp(`^${escapeRegex(v)}$`, 'i')) };

  const pageNumber = Math.max(1, Number.parseInt(page, 10) || 1);
  const pageSize = Math.min(100, Math.max(1, Number.parseInt(limit, 10) || 20));
  const query = Problem.find(f).select('title slug difficulty topics tags').sort({ createdAt: 1 });
  const [items, total] = await Promise.all([
    query.skip((pageNumber - 1) * pageSize).limit(pageSize),
    Problem.countDocuments(f),
  ]);
  res.json({
    items,
    total,
    page: pageNumber,
    pages: Math.max(1, Math.ceil(total / pageSize)),
    limit: pageSize,
  });
}));

r.get('/:slug', h(async (req, res) => {
  const p = await Problem.findOne({ slug: req.params.slug });
  if (!p) return bad(res, 'Problem not found', 404);
  res.json(view(p));
}));

async function prepare(req, res) {
  const { code, language } = req.body || {};
  if (typeof code !== 'string' || !code.trim()) return bad(res, 'Write some code first'), null;
  if (code.length > MAX_CODE) return bad(res, `Code is too long (max ${MAX_CODE} characters)`), null;
  if (!getLanguage(language)) return bad(res, 'Unsupported language'), null;
  const problem = await Problem.findOne({ slug: req.params.slug });
  if (!problem) return bad(res, 'Problem not found', 404), null;
  return { code, language, problem };
}

// Run: sample tests, or one run with custom input. Not saved.
r.post('/:slug/run', requireAuth, execLimiter, h(async (req, res) => {
  const ctx = await prepare(req, res);
  if (!ctx) return;
  const { code, language, problem } = ctx;
  const base = { language, code, timeLimitMs: problem.timeLimitMs, memoryLimitMb: problem.memoryLimitMb };
  const { input } = req.body;
  if (typeof input === 'string' && input.length) {
    if (input.length > MAX_INPUT) return bad(res, 'Custom input is too large');
    const out = await runCustom({ ...base, input });
    if (out.verdict === 'Internal Error') return bad(res, `Judge unavailable: ${out.stderr}`, 503);
    return res.json({ mode: 'custom', ...out });
  }
  const out = await judgeTests({ ...base, tests: problem.testCases.filter((t) => t.isSample) });
  if (out.verdict === 'Internal Error') return bad(res, `Judge unavailable: ${out.results.at(-1)?.stderr || 'unknown error'}`, 503);
  res.json({ mode: 'samples', ...out });
}));

// Submit: all tests (samples + hidden). Saved to history.
r.post('/:slug/submit', requireAuth, execLimiter, h(async (req, res) => {
  const ctx = await prepare(req, res);
  if (!ctx) return;
  const { code, language, problem } = ctx;
  const out = await judgeTests({ language, code, tests: problem.testCases, timeLimitMs: problem.timeLimitMs, memoryLimitMb: problem.memoryLimitMb });
  if (out.verdict === 'Internal Error') return bad(res, `Judge unavailable: ${out.results.at(-1)?.stderr || 'unknown error'}`, 503);
  const sub = await Submission.create({ user: req.user._id, problem: problem._id, language, code, ...out });
  res.json({ id: sub._id, createdAt: sub.createdAt, ...out });
}));

export default r;
