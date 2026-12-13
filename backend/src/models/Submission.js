import mongoose from 'mongoose';
const schema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    problem: { type: mongoose.Schema.Types.ObjectId, ref: 'Problem', required: true, index: true },
    contest: { type: mongoose.Schema.Types.ObjectId, ref: 'Contest', index: true },
    language: { type: String, required: true },
    code: { type: String, required: true },
    verdict: { type: String, required: true },
    passed: Number,
    total: Number,
    timeMs: Number,
    results: { type: mongoose.Schema.Types.Mixed },
  },
  { timestamps: true }
);
schema.index({ user: 1, createdAt: -1 });
export default mongoose.model('Submission', schema);
