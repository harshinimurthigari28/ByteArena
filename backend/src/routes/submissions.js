import { Router } from 'express';
import mongoose from 'mongoose';
import Submission from '../models/Submission.js';
import Problem from '../models/Problem.js';
import { requireAuth } from '../middleware/auth.js';
import { h, bad } from '../utils.js';

const r = Router();
r.use(requireAuth);

r.get('/', h(async (req, res) => {
  const f = { user: req.user._id };
  if (typeof req.query.problem === 'string') {
    const p = await Problem.findOne({ slug: req.query.problem }).select('_id');
    if (!p) return res.json([]);
    f.problem = p._id;
  }
  const items = await Submission.find(f).select('-code -results').sort({ createdAt: -1 }).limit(50).populate('problem', 'title slug difficulty');
  res.json(items);
}));

r.get('/:id', h(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return bad(res, 'Submission not found', 404);
  const s = await Submission.findById(req.params.id).populate('problem', 'title slug');
  if (!s || (!s.user.equals(req.user._id) && req.user.role !== 'admin')) return bad(res, 'Submission not found', 404);
  res.json(s);
}));
export default r;
