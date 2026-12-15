# ByteArena — Online Coding Judge (MERN)

React + Vite + Tailwind frontend, Express + MongoDB + Mongoose + JWT backend, Monaco editor, and an OnlineCompiler REST API that executes submitted code against stored test cases. Python is supported now; the judge is built so other languages can be added.

## Features

| Area | Status |
|---|---|
| Register / login (JWT, bcrypt), roles `user` / `admin` | Done |
| Problems with difficulty, tags, time/memory limits, search and difficulty filter | Done |
| Monaco editor, language picker, per-problem draft saved in the browser | Done |
| **Run**: sample tests, or one run with your own stdin (not saved) | Done |
| **Submit**: all tests (samples + hidden), saved to history | Done |
| Verdicts: Accepted, Wrong Answer, Runtime Error, Time Limit, Memory Limit, Output Limit, Internal Error | Done |
| Submission history per problem (with "load code") and recent submissions on dashboard | Done |
| Dashboard: solved count, acceptance rate, progress by difficulty | Done |
| Admin problem CRUD, including hidden test cases | Done |
| Languages other than Python | **Not implemented** (architecture ready, see below) |
| Markdown / math rendering in problem statements | **Not implemented** (plain text) |
| Pagination for problems and submissions (history capped at 50) | **Not implemented** |
| Persistent job queue / worker processes | **Not implemented** (judging happens inside the HTTP request) |
| Special judges (multiple valid answers), interactive problems | **Not implemented** (exact match, trailing whitespace ignored) |
| Password reset, email verification, user management UI | **Not implemented** |
| Automated tests | **Not implemented** |
| Containerized API/frontend (only MongoDB is in `docker-compose.yml`) | **Not implemented** |

> **Not verified here:** the code was syntax-checked and the frontend production build was run, but this package was assembled without a live MongoDB or OnlineCompiler API key, so the end-to-end judge has not been executed by the author. Follow "Verify the judge" below on your machine before trusting it.

## Prerequisites

Node.js 18+, a MongoDB instance (or Docker Compose for local MongoDB), and an [OnlineCompiler API key](https://api.onlinecompiler.io/compilers/api-keys/).

## Setup

```bash
# 1. MongoDB (skip if you already have an instance)
docker compose up -d

# 2. Backend
cd backend
cp .env.example .env        # then edit JWT_SECRET, ONLINECOMPILER_API_KEY, ADMIN_EMAIL, ADMIN_PASSWORD
npm install
npm run seed                # creates the admin user and 3 starter problems
npm run seed:contests       # creates or updates 10 sample contests
npm run dev                 # http://localhost:5000

# 3. Frontend (new terminal)
cd frontend
npm install
npm run dev                 # http://localhost:5173
```

Open http://localhost:5173, sign in with the admin credentials from `.env`, and the **Admin** link appears in the navbar. Registered users are always regular users; promote someone by setting `ADMIN_EMAIL` to their email and running `npm run seed` again.

### Verify the judge

1. Confirm `ONLINECOMPILER_API_KEY` is set in `backend/.env`.
2. Open "Sum of Two Numbers", submit `a,b=map(int,input().split());print(a+b)`. Expect **Accepted**.
3. Submit `while True: pass` → **Time Limit Exceeded**. Submit `print(1/0)` → **Runtime Error** (traceback shown on samples).
4. Submit `import urllib.request;print(urllib.request.urlopen("http://example.com").read())` → should fail because the execution sandbox has no network.

## Architecture

```
backend/src
  index.js            app setup, middleware, Mongo connection
  config.js           env loading (fails fast on missing vars)
  models/             User, Problem (with embedded test cases), Submission
  middleware/auth.js  JWT verification, admin guard
  routes/             auth, problems (+run/submit), admin, submissions, stats
  judge/
    index.js          judgeTests / runCustom, verdict logic, concurrency limiter
    sandbox.js        OnlineCompiler REST API adapter
    languages/        one file per language + registry (index.js)
frontend/src
  pages/ components/ api.js auth.jsx
```

**Judging flow:** `POST /api/problems/:slug/submit` → validate → for each test case POST the code and stdin to the OnlineCompiler synchronous API → compare normalized stdout (CRLF → LF, trailing whitespace per line and at the end ignored) → stop at the first failing test → save the submission. Hidden test inputs/outputs are never sent to the client; only the verdict and timing are.

**Execution limits per run:** OnlineCompiler applies its isolated, network-less sandbox, the configured memory limit, and the problem time limit. Output is capped by the provider and reported as `Output Limit Exceeded` when truncated.

### Adding a language

1. Create `backend/src/judge/languages/<lang>.js` exporting `{ id, label, monaco, starter, compiler }` (copy `python.js`). `compiler` is the OnlineCompiler compiler identifier.
2. Register it in `languages/index.js`. The language dropdown, validation and Monaco mode pick it up automatically.

The provider handles compilation and execution for supported compiler identifiers.

## API summary

`POST /api/auth/register|login`, `GET /api/auth/me` · `GET /api/problems`, `GET /api/problems/:slug`, `GET /api/problems/languages` · `POST /api/problems/:slug/run|submit` (auth) · `GET /api/submissions[?problem=slug]`, `GET /api/submissions/:id` (auth) · `GET /api/stats/me` (auth) · `/api/admin/problems` GET/POST/PUT/DELETE (admin).

## Security limitations — read before exposing this to the internet

- **The API key is a server secret.** Keep it in the backend environment and never expose it in frontend code.
- **Provider availability affects judging.** API errors are surfaced as `Internal Error`; transient 429/503 responses with `Retry-After` are retried.
- **Time limits are provider-reported run times.** The backend adds a short request timeout slack, so measured times are not suitable for strict performance ranking.
- **Concurrency is local to this process.** A burst of submissions is bounded by `MAX_CONCURRENT_JUDGE` and the per-IP rate limit (20 runs/min).
- **Judging runs inside the request.** Long queues will hit HTTP timeouts, and a backend restart loses in-flight judging. Use a real queue (BullMQ/Redis) for production.
- **JWTs are stored in `localStorage`** (readable by any XSS) and cannot be revoked before they expire (7 days). Auth endpoints are rate limited, but there is no lockout, email verification or password reset.
- **Admin-authored content is rendered as plain text** (safe from XSS) but admins are fully trusted: they can delete problems and their submissions.
- **Monaco loads from a CDN** (jsDelivr) by default, so the editor needs internet access.
- **No HTTPS** is configured; terminate TLS in a reverse proxy. Set a strong `JWT_SECRET` and restrict `CLIENT_ORIGIN`.
- Plagiarism detection, abuse monitoring and audit logs are not implemented.

## Production notes

`cd frontend && npm run build` produces `frontend/dist`. Serve it with any static host and either proxy `/api` to the backend or set `VITE_API_URL` at build time. The backend requires network access to `api.onlinecompiler.io`.
