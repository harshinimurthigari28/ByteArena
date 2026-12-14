import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import mongoose from 'mongoose';
import rateLimit from 'express-rate-limit';
import { config } from './config.js';
import authRoutes from './routes/auth.js';
import problemRoutes from './routes/problems.js';
import adminRoutes from './routes/admin.js';
import submissionRoutes from './routes/submissions.js';
import statsRoutes from './routes/stats.js';
import contestRoutes from './routes/contests.js';
import adminContestRoutes from './routes/adminContests.js';
import studyPlanRoutes from './routes/studyPlans.js';
import leaderboardRoutes from './routes/leaderboards.js';
import { checkDocker } from './judge/index.js';
import { setServers } from 'node:dns';

const app = express();
app.use(helmet());
app.use(cors({ origin: config.clientOrigin }));
app.use(express.json({ limit: '200kb' }));

app.get('/api/health', (req, res) => res.json({ ok: true }));
app.use('/api/auth', rateLimit({ windowMs: 15 * 60_000, limit: 50, standardHeaders: true, legacyHeaders: false, message: { error: 'Too many attempts. Try again later.' } }), authRoutes);
app.use('/api/problems', problemRoutes);
app.use('/api/admin/problems', adminRoutes);
app.use('/api/submissions', submissionRoutes);
app.use('/api/stats', statsRoutes);
app.use('/api/contests', contestRoutes);
app.use('/api/admin/contests', adminContestRoutes);
app.use('/api/study-plans', studyPlanRoutes);
app.use('/api/leaderboards', leaderboardRoutes);

app.use('/api', (req, res) => res.status(404).json({ error: 'Not found' }));
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (err.name === 'ValidationError') return res.status(400).json({ error: Object.values(err.errors).map((e) => e.message).join('; ') });
  if (err.name === 'CastError') return res.status(404).json({ error: 'Not found' });
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON' });
  if (err.type === 'entity.too.large') return res.status(413).json({ error: 'Request too large' });
  console.error(err);
  res.status(500).json({ error: 'Something went wrong on the server' });
});
setServers(['8.8.8.8', '1.1.1.1']);
await mongoose.connect(config.mongoUri);
console.log('[db] connected');
await checkDocker();
app.listen(config.port, () => console.log(`[api] listening on http://localhost:${config.port}`));
