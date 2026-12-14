import bcrypt from 'bcryptjs';
import { setServers } from 'node:dns';
import mongoose from 'mongoose';
import { config } from './config.js';
import User from './models/User.js';

if (!config.adminEmail?.trim() || !config.adminPassword) {
  throw new Error('ADMIN_EMAIL and ADMIN_PASSWORD must be set in .env');
}

const email = config.adminEmail.trim().toLowerCase();

setServers(['8.8.8.8', '1.1.1.1']);
await mongoose.connect(config.mongoUri);

try {
  const existing = await User.findOne({ email });

  if (existing) {
    const wasAdmin = existing.role === 'admin';
    existing.role = 'admin';
    existing.passwordHash = await bcrypt.hash(config.adminPassword, 10);
    await existing.save();
    console.log(wasAdmin
      ? `Reset password for admin ${email}`
      : `Promoted existing user ${email} to admin and reset password`);
  } else {
    await User.create({
      username: 'admin',
      email,
      passwordHash: await bcrypt.hash(config.adminPassword, 10),
      role: 'admin',
    });
    console.log(`Created admin ${email}`);
  }
} finally {
  await mongoose.disconnect();
}