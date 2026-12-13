import { Router } from 'express';
import Contest from '../models/Contest.js';
import Problem from '../models/Problem.js';
import Submission from '../models/Submission.js';
import { requireAuth, requireAdmin } from '../middleware/auth.js';
import { h, bad, slugify } from '../utils.js';

const r = Router();
r.use(requireAuth, requireAdmin);

async function uniqueSlug(title, ignoreId) {
  const base = slugify(title || 'contest');
  let slug = base;
  let n = 2;
  while (await Contest.findOne({ slug, _id: { $ne: ignoreId } })) slug = `${base}-${n++}`;
  return slug;
}

r.get('/', h(async (req, res) => {
  res.json(await Contest.find().populate('problems.problem', 'title slug').sort({ startAt: -1 }));
}));

r.post('/', h(async (req, res) => {
  const b = req.body || {};
  const problemIds = Array.isArray(b.problemIds) ? b.problemIds : [];
  const problems = await Problem.find({ _id: { $in: problemIds } });
  const byId = new Map(problems.map((p) => [String(p._id), p]));
  const entries = problemIds.map((id, i) => ({
    problem: byId.get(String(id)),
    points: Array.isArray(b.points) ? Number(b.points[i]) || 100 : 100,
  })).filter((entry) => entry.problem);
  if (!entries.length) return bad(res, 'Select at least one valid problem');
  const contest = await Contest.create({
    title: b.title,
    slug: await uniqueSlug(b.title),
    description: b.description,
    startAt: new Date(b.startAt),
    endAt: new Date(b.endAt),
    problems: entries,
  });
  res.status(201).json(contest);
}));

r.put('/:id', h(async (req, res) => {
  const contest = await Contest.findById(req.params.id);
  if (!contest) return bad(res, 'Contest not found', 404);
  const b = req.body || {};
  const titleChanged = b.title && b.title !== contest.title;
  const problemIds = Array.isArray(b.problemIds) ? b.problemIds : [];
  const problems = await Problem.find({ _id: { $in: problemIds } });
  const byId = new Map(problems.map((p) => [String(p._id), p]));
  const entries = problemIds.map((id, i) => ({
    problem: byId.get(String(id)),
    points: Array.isArray(b.points) ? Number(b.points[i]) || 100 : 100,
  })).filter((entry) => entry.problem);
  if (!entries.length) return bad(res, 'Select at least one valid problem');
  contest.title = b.title;
  contest.description = b.description;
  contest.startAt = new Date(b.startAt);
  contest.endAt = new Date(b.endAt);
  contest.problems = entries;
  if (titleChanged) contest.slug = await uniqueSlug(b.title, contest._id);
  await contest.save();
  res.json(contest);
}));

r.delete('/:id', h(async (req, res) => {
  const contest = await Contest.findByIdAndDelete(req.params.id);
  if (!contest) return bad(res, 'Contest not found', 404);
  await Submission.updateMany({ contest: contest._id }, { $unset: { contest: '' } });
  res.json({ ok: true });
}));

export default r;
