import { Router } from 'express';
import Problem from '../models/Problem.js';
import Submission from '../models/Submission.js';
import { requireAuth } from '../middleware/auth.js';
import { h, bad, escapeRegex, slugify } from '../utils.js';

const r = Router();
const difficultyOrder = { Easy: 1, Medium: 2, Hard: 3 };

async function getTopicList() {
  const problems = await Problem.find({ topics: { $exists: true, $ne: [] } })
    .select('topics difficulty');
  const topics = new Map();
  for (const problem of problems) {
    for (const topic of problem.topics || []) {
      const clean = String(topic).trim();
      if (!clean) continue;
      const key = clean.toLowerCase();
      if (!topics.has(key)) topics.set(key, { topic: clean, total: 0, difficulty: { Easy: 0, Medium: 0, Hard: 0 } });
      const plan = topics.get(key);
      plan.total++;
      if (plan.difficulty[problem.difficulty] !== undefined) plan.difficulty[problem.difficulty]++;
    }
  }
  return [...topics.values()].sort((a, b) => a.topic.localeCompare(b.topic));
}

async function resolveTopic(slug) {
  const topics = await getTopicList();
  return topics.find((plan) => slugify(plan.topic) === slug);
}

r.get('/', h(async (req, res) => {
  res.json(await getTopicList());
}));

r.get('/progress/me', requireAuth, h(async (req, res) => {
  const [plans, solvedIds] = await Promise.all([
    getTopicList(),
    Submission.distinct('problem', { user: req.user._id, verdict: 'Accepted' }),
  ]);
  const solvedSet = new Set(solvedIds.map(String));
  const problemProgress = await Promise.all(plans.map(async (plan) => {
    const regex = new RegExp(`^${escapeRegex(plan.topic)}$`, 'i');
    const problems = await Problem.find({ topics: regex }).select('_id');
    const solved = problems.filter((problem) => solvedSet.has(String(problem._id))).length;
    return {
      topic: plan.topic,
      slug: slugify(plan.topic),
      total: problems.length,
      solved,
      percent: problems.length ? Math.round((solved / problems.length) * 100) : 0,
    };
  }));
  const total = problemProgress.reduce((sum, item) => sum + item.total, 0);
  const solved = problemProgress.reduce((sum, item) => sum + item.solved, 0);
  res.json({
    overall: {
      total,
      solved,
      percent: total ? Math.round((solved / total) * 100) : 0,
    },
    topics: problemProgress,
  });
}));

r.get('/:slug', h(async (req, res) => {
  const plan = await resolveTopic(req.params.slug);
  if (!plan) return bad(res, 'Study plan not found', 404);
  const regex = new RegExp(`^${escapeRegex(plan.topic)}$`, 'i');
  const problems = await Problem.find({ topics: regex })
    .select('title slug difficulty topics tags');
  problems.sort((a, b) => difficultyOrder[a.difficulty] - difficultyOrder[b.difficulty] || a.title.localeCompare(b.title));
  res.json({
    topic: plan.topic,
    slug: slugify(plan.topic),
    total: problems.length,
    difficulty: {
      Easy: problems.filter((p) => p.difficulty === 'Easy').length,
      Medium: problems.filter((p) => p.difficulty === 'Medium').length,
      Hard: problems.filter((p) => p.difficulty === 'Hard').length,
    },
    problems,
  });
}));

export default r;
