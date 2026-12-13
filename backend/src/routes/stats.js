import { Router } from 'express';
import Submission from '../models/Submission.js';
import Problem from '../models/Problem.js';
import { requireAuth } from '../middleware/auth.js';
import { h } from '../utils.js';

const r = Router();
r.get('/me', requireAuth, h(async (req, res) => {
  const user = req.user._id;
  const [totalSubmissions, accepted, solvedIds, allProblems, recent] = await Promise.all([
    Submission.countDocuments({ user }),
    Submission.countDocuments({ user, verdict: 'Accepted' }),
    Submission.distinct('problem', { user, verdict: 'Accepted' }),
    Problem.find().select('difficulty'),
    Submission.find({ user }).select('-code -results').sort({ createdAt: -1 }).limit(10).populate('problem', 'title slug difficulty'),
  ]);
  const solvedSet = new Set(solvedIds.map(String));
  const byDifficulty = { Easy: { solved: 0, total: 0 }, Medium: { solved: 0, total: 0 }, Hard: { solved: 0, total: 0 } };
  for (const p of allProblems) {
    byDifficulty[p.difficulty].total++;
    if (solvedSet.has(String(p._id))) byDifficulty[p.difficulty].solved++;
  }
  const solvedSlugs = solvedIds.length ? (await Problem.find({ _id: { $in: solvedIds } }).select('slug')).map((p) => p.slug) : [];
  res.json({ totalSubmissions, accepted, acceptanceRate: totalSubmissions ? Math.round((accepted / totalSubmissions) * 100) : 0, solved: solvedIds.length, byDifficulty, solvedSlugs, recent });
}));
export default r;
