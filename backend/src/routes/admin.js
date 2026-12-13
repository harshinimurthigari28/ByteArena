import { Router } from 'express';
import Problem from '../models/Problem.js';
import Submission from '../models/Submission.js';
import { requireAuth, requireAdmin } from '../middleware/auth.js';
import { h, bad, slugify } from '../utils.js';

const r = Router();
r.use(requireAuth, requireAdmin);

// Whitelist fields (no mass assignment)
const pick = (b = {}) => ({
  title: b.title, description: b.description, difficulty: b.difficulty,
  topics: Array.isArray(b.topics) ? b.topics.map(String).map((t) => t.trim()).filter(Boolean) : [],
  tags: Array.isArray(b.tags) ? b.tags.map(String).map((t) => t.trim()).filter(Boolean) : [],
  timeLimitMs: Number(b.timeLimitMs) || 2000, memoryLimitMb: Number(b.memoryLimitMb) || 128,
  testCases: Array.isArray(b.testCases)
    ? b.testCases.map((t) => ({ input: String(t.input ?? ''), expectedOutput: String(t.expectedOutput ?? ''), isSample: !!t.isSample }))
    : [],
});

async function uniqueSlug(title, ignoreId) {
  const base = slugify(title || '');
  let slug = base, n = 2;
  while (await Problem.findOne({ slug, _id: { $ne: ignoreId } })) slug = `${base}-${n++}`;
  return slug;
}

r.get('/', h(async (req, res) => res.json(await Problem.find().select('title slug difficulty topics tags createdAt').sort({ createdAt: -1 }))));
r.get('/:id', h(async (req, res) => {
  const p = await Problem.findById(req.params.id);
  p ? res.json(p) : bad(res, 'Problem not found', 404);
}));
r.post('/', h(async (req, res) => {
  const data = pick(req.body);
  const p = await Problem.create({ ...data, slug: await uniqueSlug(data.title) });
  res.status(201).json(p);
}));
r.put('/:id', h(async (req, res) => {
  const p = await Problem.findById(req.params.id);
  if (!p) return bad(res, 'Problem not found', 404);
  const data = pick(req.body);
  const titleChanged = data.title && data.title !== p.title;
  Object.assign(p, data);
  if (titleChanged) p.slug = await uniqueSlug(data.title, p._id);
  await p.save();
  res.json(p);
}));
r.delete('/:id', h(async (req, res) => {
  const p = await Problem.findByIdAndDelete(req.params.id);
  if (!p) return bad(res, 'Problem not found', 404);
  await Submission.deleteMany({ problem: p._id });
  res.json({ ok: true });
}));
export default r;
