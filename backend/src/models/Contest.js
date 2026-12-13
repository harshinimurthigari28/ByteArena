import mongoose from 'mongoose';

const contestProblem = new mongoose.Schema(
  {
    problem: { type: mongoose.Schema.Types.ObjectId, ref: 'Problem', required: true },
    points: { type: Number, default: 100, min: 1, max: 10000 },
  },
  { _id: false }
);

const schema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 120 },
    slug: { type: String, required: true, unique: true, index: true },
    description: { type: String, required: true, trim: true },
    startAt: { type: Date, required: true },
    endAt: { type: Date, required: true },
    problems: { type: [contestProblem], default: [] },
    participants: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  },
  { timestamps: true }
);

schema.pre('validate', function validateTimes() {
  if (this.endAt <= this.startAt) this.invalidate('endAt', 'End time must be after start time');
});

export default mongoose.model('Contest', schema);
