import { Router } from 'express';
import Contest from '../models/Contest.js';
import Submission from '../models/Submission.js';
import { h, bad } from '../utils.js';

const r = Router();
const DIFFICULTY_POINTS = { Easy: 100, Medium: 300, Hard: 600 };

function rankRows(rows) {
  const ranked = [...rows].sort((a, b) =>
    b.score - a.score ||
    b.solved - a.solved ||
    (a.firstAcceptedAt || Infinity) - (b.firstAcceptedAt || Infinity) ||
    a.username.localeCompare(b.username)
  );
  let previous = null;
  let rank = 0;
  return ranked.map((row, index) => {
    const tieKey = `${row.score}:${row.solved}:${row.firstAcceptedAt?.getTime?.() || 0}`;
    if (tieKey !== previous) rank = index + 1;
    previous = tieKey;
    const { firstAcceptedAt, userId, ...publicRow } = row;
    return { rank, ...publicRow };
  });
}

async function buildPracticeLeaderboard(since) {
  const filter = { verdict: 'Accepted', ...(since ? { createdAt: { $gte: since } } : {}) };
  const submissions = await Submission.find(filter)
    .select('user problem createdAt')
    .populate('user', 'username')
    .populate('problem', 'difficulty')
    .sort({ createdAt: 1 });

  const byUser = new Map();
  for (const submission of submissions) {
    if (!submission.user || !submission.problem) continue;
    const key = String(submission.user._id);
    if (!byUser.has(key)) {
      byUser.set(key, {
        userId: submission.user._id,
        username: submission.user.username,
        score: 0,
        solved: 0,
        firstAcceptedAt: submission.createdAt,
        solvedProblems: new Set(),
      });
    }
    const row = byUser.get(key);
    const problemKey = String(submission.problem._id);
    if (row.solvedProblems.has(problemKey)) continue;
    row.solvedProblems.add(problemKey);
    row.score += DIFFICULTY_POINTS[submission.problem.difficulty] || 0;
    row.solved++;
  }

  const rows = [...byUser.values()].map((row) => ({
    userId: row.userId,
    username: row.username,
    score: row.score,
    solved: row.solved,
    firstAcceptedAt: row.firstAcceptedAt,
  }));
  return rankRows(rows);
}

r.get('/global', h(async (req, res) => {
  res.json({
    rules: 'Unique accepted problems: Easy = 100 points, Medium = 300 points, Hard = 600 points. Ties: most solved, earliest first accepted submission, then username.',
    leaderboard: await buildPracticeLeaderboard(),
  });
}));

r.get('/weekly', h(async (req, res) => {
  const now = new Date();
  const since = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  res.json({
    since,
    rules: 'Accepted submissions in the last 7 days; one score per unique problem. Easy = 100 points, Medium = 300 points, Hard = 600 points. Ties: most solved, earliest accepted submission, then username.',
    leaderboard: await buildPracticeLeaderboard(since),
  });
}));

r.get('/contests', h(async (req, res) => {
  const contests = await Contest.find()
    .sort({ endAt: -1 })
    .select('title slug startAt endAt');
  res.json(contests.map((contest) => ({
    title: contest.title,
    slug: contest.slug,
    startAt: contest.startAt,
    endAt: contest.endAt,
  })));
}));

r.get('/contest/:slug', h(async (req, res) => {
  const contest = await Contest.findOne({ slug: req.params.slug })
    .populate('participants', 'username');
  if (!contest) return bad(res, 'Contest not found', 404);
  const problemIds = contest.problems.map((entry) => entry.problem);
  const submissions = await Submission.find({
    contest: contest._id,
    problem: { $in: problemIds },
  }).select('user problem verdict createdAt').sort({ createdAt: 1 });

  const rows = contest.participants.map((user) => ({
    userId: user._id,
    username: user.username,
    score: 0,
    solved: 0,
    penalty: 0,
  }));
  const byUser = new Map(rows.map((row) => [String(row.userId), row]));
  const points = new Map(contest.problems.map((entry) => [String(entry.problem), entry.points]));
  const state = new Map(rows.map((row) => [String(row.userId), new Map()]));

  for (const submission of submissions) {
    const row = byUser.get(String(submission.user));
    if (!row) continue;
    const problemKey = String(submission.problem);
    const userState = state.get(String(submission.user));
    const problemState = userState.get(problemKey) || { wrong: 0, solved: false };
    if (problemState.solved) continue;
    if (submission.verdict === 'Accepted') {
      problemState.solved = true;
      row.solved++;
      row.score += points.get(problemKey) || 0;
      row.penalty += Math.max(0, Math.floor((submission.createdAt - contest.startAt) / 60000)) + problemState.wrong * 20;
    } else {
      problemState.wrong++;
    }
    userState.set(problemKey, problemState);
  }

  rows.sort((a, b) =>
    b.score - a.score ||
    b.solved - a.solved ||
    a.penalty - b.penalty ||
    a.username.localeCompare(b.username)
  );
  let previous = null;
  let rank = 0;
  const leaderboard = rows.map((row, index) => {
    const tieKey = `${row.score}:${row.solved}:${row.penalty}`;
    if (tieKey !== previous) rank = index + 1;
    previous = tieKey;
    return {
      rank,
      username: row.username,
      score: row.score,
      solved: row.solved,
      penalty: row.penalty,
    };
  });
  res.json({
    contest: { title: contest.title, slug: contest.slug, startAt: contest.startAt, endAt: contest.endAt },
    rules: 'Contest points are problem-specific. Rank by total score descending, then solved descending, then penalty ascending, then username.',
    leaderboard,
  });
}));

export default r;
