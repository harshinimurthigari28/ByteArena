import { Router } from 'express';
import bcrypt from 'bcryptjs';
import User from '../models/User.js';
import { signToken, requireAuth } from '../middleware/auth.js';
import { h, bad } from '../utils.js';

const r = Router();
const pub = (u) => ({ id: u._id, username: u.username, email: u.email, role: u.role });
const isStr = (v) => typeof v === 'string';

r.post('/register', h(async (req, res) => {
  const { username, email, password } = req.body || {};
  if (![username, email, password].every(isStr)) return bad(res, 'Username, email and password are required');
  const normalizedUsername = username.trim();
  const normalizedEmail = email.trim().toLowerCase();
  if (normalizedUsername.length < 3 || normalizedUsername.length > 30) return bad(res, 'Username must be 3–30 characters');
  if (!/^\S+@\S+\.\S+$/.test(normalizedEmail)) return bad(res, 'Enter a valid email address');
  if (password.length < 8 || password.length > 72) return bad(res, 'Password must be 8–72 characters');
  if (await User.findOne({ $or: [{ email: normalizedEmail }, { username: normalizedUsername }] }))
    return bad(res, 'That username or email is already registered', 409);
  let user;
  try {
    user = await User.create({
      username: normalizedUsername,
      email: normalizedEmail,
      passwordHash: await bcrypt.hash(password, 10),
      role: 'user',
    });
  } catch (error) {
    if (error?.code !== 11000) throw error;
    const field = error.keyPattern?.email ? 'email' : error.keyPattern?.username ? 'username' : null;
    return bad(res, field ? `That ${field} is already registered` : 'That email or username is already registered', 409);
  }
  res.status(201).json({ token: signToken(user), user: pub(user) });
}));

r.post('/login', h(async (req, res) => {
  const { email, password } = req.body || {};
  if (!isStr(email) || !isStr(password)) return bad(res, 'Email and password are required');
  const user = await User.findOne({ email: email.trim().toLowerCase() });
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) return bad(res, 'Incorrect email or password', 401);
  res.json({ token: signToken(user), user: pub(user) });
}));

r.get('/me', requireAuth, (req, res) => res.json({ user: pub(req.user) }));
export default r;
