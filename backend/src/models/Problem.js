import mongoose from 'mongoose';
const testCase = new mongoose.Schema(
  {
    input: { type: String, default: '' },
    expectedOutput: { type: String, required: true },
    isSample: { type: Boolean, default: false }, // samples are visible to users; others stay hidden
  },
  { _id: false }
);
const schema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 120 },
    slug: { type: String, unique: true, index: true },
    description: { type: String, required: true },
    difficulty: { type: String, enum: ['Easy', 'Medium', 'Hard'], required: true },
    topics: [{ type: String, trim: true }],
    tags: [{ type: String, trim: true }],
    timeLimitMs: { type: Number, default: 2000, min: 500, max: 10000 },
    memoryLimitMb: { type: Number, default: 128, min: 32, max: 512 },
    testCases: {
      type: [testCase],
      validate: [(v) => v.length > 0 && v.some((t) => t.isSample), 'Add at least one test case, and mark at least one as a sample'],
    },
  },
  { timestamps: true }
);
export default mongoose.model('Problem', schema);
