import { Router } from 'express';
import Contest from '../models/Contest.js';
import Problem from '../models/Problem.js';
import Submission from '../models/Submission.js';
import { requireAuth } from '../middleware/auth.js';
import { judgeTests } from '../judge/index.js';
import { getLanguage } from '../judge/index.js';
import { h, bad } from '../utils.js';

const r = Router();
const MAX_CODE = 50_000;

const statusFor = (contest, now = new Date()) => {
  if (now < contest.startAt) return 'Upcoming';
  if (now > contest.endAt) return 'Ended';
  return 'Live';
};

const publicContest = (c, now = new Date()) => ({
  id: c._id,
  title: c.title,
  slug: c.slug,
  description: c.description,
  startAt: c.startAt,
  endAt: c.endAt,
  status: statusFor(c, now),
  participantCount: c.participants?.length || 0,
  problemCount: c.problems?.length || 0,
});

const problemView = (p) => ({
  id: p._id,
  title: p.title,
  slug: p.slug,
  description: p.description,
  difficulty: p.difficulty,
  topics: p.topics,
  tags: p.tags,
  timeLimitMs: p.timeLimitMs,
  memoryLimitMb: p.memoryLimitMb,
  samples: p.testCases.filter((t) => t.isSample).map((t) => ({ input: t.input, expectedOutput: t.expectedOutput })),
});

r.get('/', h(async (req, res) => {
  const contests = await Contest.find().sort({ startAt: -1 }).select('title slug description startAt endAt problems participants');
  res.json(contests.map((c) => publicContest(c)));
}));

r.get('/:slug', h(async (req, res) => {
  const contest = await Contest.findOne({ slug: req.params.slug }).populate('problems.problem', 'title slug difficulty topics tags');
  if (!contest) return bad(res, 'Contest not found', 404);
  res.json({
    ...publicContest(contest),
    problems: contest.problems.map((entry, i) => ({
      letter: String.fromCharCode(65 + i),
      points: entry.points,
      id: entry.problem._id,
      title: entry.problem.title,
      slug: entry.problem.slug,
      difficulty: entry.problem.difficulty,
      topics: entry.problem.topics,
      tags: entry.problem.tags,
    })),
  });
}));

r.post('/:slug/register', requireAuth, h(async (req, res) => {
  const contest = await Contest.findOne({ slug: req.params.slug });
  if (!contest) return bad(res, 'Contest not found', 404);
  if (contest.endAt < new Date()) return bad(res, 'Registration is closed', 400);
  if (!contest.participants.some((id) => id.equals(req.user._id))) {
    contest.participants.push(req.user._id);
    await contest.save();
  }
  res.json({ registered: true, participantCount: contest.participants.length });
}));

r.get('/:slug/problems/:problemSlug', h(async (req, res) => {
  const contest = await Contest.findOne({ slug: req.params.slug }).populate('problems.problem');
  if (!contest) return bad(res, 'Contest not found', 404);
  const entry = contest.problems.find((p) => p.problem.slug === req.params.problemSlug);
  if (!entry) return bad(res, 'Problem not found in contest', 404);
  res.json({ contest: publicContest(contest), points: entry.points, problem: problemView(entry.problem) });
}));

r.post('/:slug/problems/:problemSlug/submit', requireAuth, h(async (req, res) => {
  const contest = await Contest.findOne({ slug: req.params.slug }).populate('problems.problem');
  if (!contest) return bad(res, 'Contest not found', 404);
  const now = new Date();
  if (now < contest.startAt) return bad(res, 'Contest has not started', 400);
  if (now > contest.endAt) return bad(res, 'Contest has ended', 400);
  if (!contest.participants.some((id) => id.equals(req.user._id))) return bad(res, 'Register for the contest before submitting', 403);
  const entry = contest.problems.find((p) => p.problem.slug === req.params.problemSlug);
  if (!entry) return bad(res, 'Problem not found in contest', 404);
  const { code, language } = req.body || {};
  if (typeof code !== 'string' || !code.trim()) return bad(res, 'Write some code first');
  if (code.length > MAX_CODE) return bad(res, `Code is too long (max ${MAX_CODE} characters)`);
  if (!getLanguage(language)) return bad(res, 'Unsupported language');
  const problem = entry.problem;
  const out = await judgeTests({
    language,
    code,
    tests: problem.testCases,
    timeLimitMs: problem.timeLimitMs,
    memoryLimitMb: problem.memoryLimitMb,
  });
  if (out.verdict === 'Internal Error') return bad(res, `Judge unavailable: ${out.results.at(-1)?.stderr || 'unknown error'}`, 503);
  const sub = await Submission.create({
    user: req.user._id,
    problem: problem._id,
    contest: contest._id,
    language,
    code,
    ...out,
  });
  res.json({ id: sub._id, createdAt: sub.createdAt, ...out });
}));

r.get('/:slug/leaderboard', h(async (req, res) => {
  const contest = await Contest.findOne({ slug: req.params.slug }).populate('participants', 'username');
  if (!contest) return bad(res, 'Contest not found', 404);
  const problemIds = contest.problems.map((p) => p.problem);
  const submissions = await Submission.find({
    contest: contest._id,
    problem: { $in: problemIds },
  }).select('user problem verdict createdAt').sort({ createdAt: 1 });

  const rows = contest.participants.map((user) => ({
    userId: user._id,
    username: user.username,
    solved: 0,
    score: 0,
    penalty: 0,
    problems: {},
  }));
  const byUser = new Map(rows.map((row) => [String(row.userId), row]));
  const problemPoints = new Map(contest.problems.map((p) => [String(p.problem), p.points]));

  for (const submission of submissions) {
    const row = byUser.get(String(submission.user));
    if (!row) continue;
    const problemId = String(submission.problem);
    const cell = row.problems[problemId] || { wrong: 0, solved: false, solvedAt: null };
    if (cell.solved) continue;
    if (submission.verdict === 'Accepted') {
      cell.solved = true;
      cell.solvedAt = submission.createdAt;
      row.solved++;
      row.score += problemPoints.get(problemId) || 0;
      row.penalty += Math.max(0, Math.floor((submission.createdAt - contest.startAt) / 60000)) + cell.wrong * 20;
    } else {
      cell.wrong++;
    }
    row.problems[problemId] = cell;
  }

  rows.sort((a, b) => b.score - a.score || b.solved - a.solved || a.penalty - b.penalty || a.username.localeCompare(b.username));
  const leaderboard = rows.map((row, i) => ({
    rank: i + 1,
    username: row.username,
    solved: row.solved,
    score: row.score,
    penalty: row.penalty,
    problems: Object.fromEntries(
      contest.problems.map((entry) => {
        const cell = row.problems[String(entry.problem)] || { wrong: 0, solved: false };
        return [String(entry.problem), { wrong: cell.wrong, solved: cell.solved }];
      })
    ),
  }));
  res.json({ contest: publicContest(contest), leaderboard });
}));

export default r;
