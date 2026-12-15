import 'dotenv/config';
const need = (k) => {
  if (!process.env[k]) throw new Error(`Missing required env var ${k} (see .env.example)`);
  return process.env[k];
};
export const config = {
  port: Number(process.env.PORT) || 5000,
  mongoUri: need('MONGO_URI'),
  jwtSecret: need('JWT_SECRET'),
  onlineCompilerApiKey: need('ONLINECOMPILER_API_KEY'),
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  maxConcurrentJudge: Number(process.env.MAX_CONCURRENT_JUDGE) || 2,
  adminEmail: process.env.ADMIN_EMAIL,
  adminPassword: process.env.ADMIN_PASSWORD,
};
