# ByteArena — Online Coding Judge (MERN)

React + Vite + Tailwind frontend, Express + MongoDB + Mongoose + JWT backend, Monaco editor, and a Docker-based sandbox that really executes submitted code against stored test cases. Python is supported now; the judge is built so other languages can be added.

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

> **Not verified here:** the code was syntax-checked and the frontend production build was run, but this package was assembled in an environment without Docker or MongoDB, so the end-to-end judge has not been executed by the author. Follow "Verify the sandbox" below on your machine before trusting it.

## Prerequisites

Node.js 18+, Docker (running), and either Docker Compose or a MongoDB instance.

## Setup

```bash
# 1. MongoDB
docker compose up -d

# 2. Sandbox image used for Python
docker pull python:3.12-alpine

# 3. Backend
cd backend
cp .env.example .env        # then edit JWT_SECRET, ADMIN_EMAIL, ADMIN_PASSWORD
npm install
npm run seed                # creates the admin user and 3 starter problems
npm run seed:contests       # creates or updates 10 sample contests
npm run dev                 # http://localhost:5000

# 4. Frontend (new terminal)
cd frontend
npm install
npm run dev                 # http://localhost:5173
```

Open http://localhost:5173, sign in with the admin credentials from `.env`, and the **Admin** link appears in the navbar. Registered users are always regular users; promote someone by setting `ADMIN_EMAIL` to their email and running `npm run seed` again.

### Verify the sandbox

1. On startup the backend warns if `docker` or the image is missing.
2. Open "Sum of Two Numbers", submit `a,b=map(int,input().split());print(a+b)`. Expect **Accepted**.
3. Submit `while True: pass` → **Time Limit Exceeded**. Submit `print(1/0)` → **Runtime Error** (traceback shown on samples).
4. Submit `import urllib.request;print(urllib.request.urlopen("http://example.com").read())` → should fail (no network).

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
    sandbox.js        one `docker run` per test case
    languages/        one file per language + registry (index.js)
frontend/src
  pages/ components/ api.js auth.jsx
```

**Judging flow:** `POST /api/problems/:slug/submit` → validate → for each test case start a fresh container with the code and stdin → compare normalized stdout (CRLF → LF, trailing whitespace per line and at the end ignored) → stop at the first failing test → save the submission. Hidden test inputs/outputs are never sent to the client; only the verdict and timing are.

**Container restrictions per run:** `--network none`, `--memory` + equal `--memory-swap`, `--cpus 0.5`, `--pids-limit 64`, `--read-only` root filesystem with a 16 MB `noexec` tmpfs, `--cap-drop ALL`, `no-new-privileges`, non-root user (65534), killed on timeout, stdout capped at 64 KB. The source code is passed via an environment variable (by name, so it is not visible in the host process list) and decoded inside the container, so no host paths are mounted.

### Adding a language

1. Create `backend/src/judge/languages/<lang>.js` exporting `{ id, label, monaco, starter, image, command }` (copy `python.js`). `command({codeB64})` returns the container env and argv.
2. Register it in `languages/index.js`. The language dropdown, validation and Monaco mode pick it up automatically.
3. Pull its image (`docker pull ...`).

For interpreted languages (Node, Ruby) step 1 is enough. **Compiled languages (C++, Java, Rust) need a compile step that does not exist yet**: the straightforward approach is a `compile` hook in the language definition that runs once per submission in a container with a short-lived writable volume, followed by the existing per-test run. That hook is not written.

## API summary

`POST /api/auth/register|login`, `GET /api/auth/me` · `GET /api/problems`, `GET /api/problems/:slug`, `GET /api/problems/languages` · `POST /api/problems/:slug/run|submit` (auth) · `GET /api/submissions[?problem=slug]`, `GET /api/submissions/:id` (auth) · `GET /api/stats/me` (auth) · `/api/admin/problems` GET/POST/PUT/DELETE (admin).

## Security limitations — read before exposing this to the internet

- **Docker is not a perfect sandbox.** Containers share the host kernel. A kernel or runtime vulnerability could allow escape. For untrusted public use, add gVisor/Kata/Firecracker, seccomp profiles, and run judging on separate machines.
- **The backend needs access to the Docker daemon.** Anyone who can control the backend process can control Docker (effectively root). Run the API as an unprivileged user in a dedicated VM, do not mount the Docker socket into other services, and do not run the judge on a machine holding secrets.
- **Time limits are wall-clock and include container start-up.** The limit is the problem's limit plus 1.5 s of slack, so measured times are imprecise and vary with machine load. Do not rely on them for strict performance ranking.
- **No disk/IO quotas beyond the 16 MB tmpfs;** CPU is capped per container but a burst of submissions is bounded only by `MAX_CONCURRENT_JUDGE` and a per-IP rate limit (20 runs/min).
- **Judging runs inside the request.** Long queues will hit HTTP timeouts, and a backend restart loses in-flight judging. Use a real queue (BullMQ/Redis) for production.
- **JWTs are stored in `localStorage`** (readable by any XSS) and cannot be revoked before they expire (7 days). Auth endpoints are rate limited, but there is no lockout, email verification or password reset.
- **Admin-authored content is rendered as plain text** (safe from XSS) but admins are fully trusted: they can delete problems and their submissions.
- **Monaco loads from a CDN** (jsDelivr) by default, so the editor needs internet access.
- **No HTTPS** is configured; terminate TLS in a reverse proxy. Set a strong `JWT_SECRET` and restrict `CLIENT_ORIGIN`.
- Plagiarism detection, abuse monitoring and audit logs are not implemented.

## Production notes

`cd frontend && npm run build` produces `frontend/dist`. Serve it with any static host and either proxy `/api` to the backend or set `VITE_API_URL` at build time. Containerizing the API itself is deliberately not included: the API would need Docker access (socket or DinD), which weakens isolation and needs a deliberate design.
