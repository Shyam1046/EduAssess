# EduAssess Global: Frontend

**Assess. Evaluate. Excel.** This is the web client for the EduAssess Global distributed online examination and automated evaluation engine. It is a React + TypeScript single-page app that talks to the existing Spring Boot microservices only through the Spring Cloud API Gateway.

- **Administrators** create examinations, author questions, monitor submissions and review evaluations.
- **Students** take time-bound multiple-choice examinations in a computer-based-testing interface and view their results.

> The backend audit, endpoint map, known limitations and the API changes needed for future features are in **[docs/BACKEND_INTEGRATION.md](docs/BACKEND_INTEGRATION.md)**. Read it before demonstrating the system.

---

## Contents

1. [Tech stack](#tech-stack)
2. [Quick start](#quick-start)
3. [Backend startup](#backend-startup)
4. [Configuration](#configuration)
5. [Features](#features)
6. [What's backend-supported vs. frontend-only](#whats-backend-supported-vs-frontend-only)
7. [Security notes](#security-notes)
8. [Exam timing](#exam-timing)
9. [Architecture](#architecture)
10. [Testing](#testing)
11. [Production deployment](#production-deployment)

---

## Tech stack

React 19 · TypeScript · Vite · Tailwind CSS v4 · shadcn/ui-style components on Radix primitives · Lucide icons · React Router · TanStack Query · Axios · React Hook Form + Zod · Recharts · Framer Motion · Sonner toasts · Vitest + React Testing Library + MSW.

The Inter font is bundled through `@fontsource-variable/inter`, so no third-party font CDN is used.

## Quick start

Requires **Node.js 20+** (22 recommended).

```bash
cd Frontend
cp .env.example .env          # VITE_API_BASE_URL=http://localhost:8000
npm install
npm run dev                   # http://localhost:3000
```

| Script | Purpose |
|---|---|
| `npm run dev` | Dev server on port 3000 |
| `npm run build` | Type-check and production build to `dist/` |
| `npm run preview` | Serve the production build locally |
| `npm test` | Run the test suite once |
| `npm run test:watch` | Tests in watch mode |
| `npm run lint` | TypeScript type-check only |

Sign in with an account provisioned in `auth-service`. The current backend hard-codes one administrator and one student account in `AuthController`. The frontend contains no credentials.

## Backend startup

Start the backend in this order (each is a Spring Boot app, `./mvnw spring-boot:run`):

1. **PostgreSQL** with databases `sdp_auth`, `sdp_exam`, `sdp_submission`, `sdp_evaluation` (credentials in each service's `application.properties`).
2. **eureka-server** (8761)
3. **auth-service** (8001), **exam-service** (8002), **evaluation-service** (8004), **submission-service** (8003)
4. **api-gateway** (8000). Wait until every service shows as UP on the Eureka dashboard.

The gateway's `CorsConfig` already allows all origins with credentials, so `npm run dev` on port 3000 works against `http://localhost:8000` with no backend change.

## Configuration

| Variable | Where | Purpose |
|---|---|---|
| `VITE_API_BASE_URL` | `.env` (build time) | Gateway base URL for local development. |
| `API_BASE_URL` | container env (runtime) | Gateway URL written into `/config.js` at start-up. Overrides the build-time value. Leave empty for same-origin. |
| `API_UPSTREAM` | container env (runtime) | Turns on the Nginx `/api/` reverse proxy to the gateway (e.g. `http://api-gateway:8000`). |
| `NGINX_RESOLVER` | container env | DNS resolver for `API_UPSTREAM` (default: Docker's `127.0.0.11`). |

URL resolution order: `window.__EDUASSESS_CONFIG__.apiBaseUrl` (runtime) → `VITE_API_BASE_URL` (build) → same origin. Nothing in the production build is hard-coded to `localhost`.

## Features

### Authentication
- Split-screen sign-in with validation, show/hide password and clear error states for wrong credentials, network failure and an expired session.
- **Keep me signed in** genuinely changes persistence: localStorage (survives restarts until the 1-hour token expires) versus sessionStorage (cleared when the tab closes).
- The role comes from the JWT `role` claim and only decides routing. Automatic logout happens at token expiry, on any 401, and across tabs.
- There is no registration or password recovery UI, because the backend has no APIs for them.

### Administrator portal (`/admin/*`)
- **Overview:** live counts of examinations, questions, submissions and evaluations; submission activity (14 days), pass vs fail, average score per exam, submissions per exam; recent tables. Every figure is derived from the list endpoints. A metric that fails to load shows **"Unavailable"**, never a fake 0, and a chart only renders when there's data for it.
- **Examinations:** search, sort, pagination, create/edit dialogs with validation, delete confirmation (warns that questions aren't cascaded), and a warning when question marks don't add up to the exam's total marks.
- **Exam detail:** metadata, the full question set with correct answers, and submissions for that exam.
- **Question bank:** exam picker, search, and an editor with a four-option layout, correct-answer toggle, marks, duplicate-option validation, a live candidate preview and "save & add another". Saved questions are read-only because the backend can't update or delete them.
- **Submissions:** search, filter by exam (uses `/submissions/exam/{id}`) and by status, sorting, pagination, Pass/Fail/Pending badges.
- **Submission detail:** official evaluation plus an *unofficial* answer review computed in the browser against the question bank, and the raw payload.
- **Evaluations:** pass rate, average score, awaiting-evaluation count, Pass/Fail/Pending tabs, and a record dialog loaded from `GET /evaluations/{id}`. There is deliberately no "create evaluation" button.

### Student portal (`/student/*`)
- **Dashboard:** available and attempted counts, completed evaluations, average score, a resume banner for an attempt in progress, upcoming exams and recent activity.
- **Available exams:** cards with duration, questions and marks, plus *your* status (not attempted / in progress / submitted). There is no invented "open/closed" schedule.
- **Instructions:** rules, a time-limit warning that is honest about what the client can do, a confirmation checkbox, and resume or previous-submission notices.
- **Live examination** (`/student/exams/:id/attempt`):
  - Header with the logo, exam title, candidate ID, HH:MM:SS countdown and a "saved on this device" indicator.
  - Question palette with five states (not visited, current, answered, marked for review, unanswered after visiting) shown by colour, legend and accessible labels.
  - Previous / Mark for review / Clear response / Save & next / Submit, plus keyboard shortcuts (A–D or 1–4, ←/→, M).
  - Every change is saved to localStorage: exam ID, question IDs, answers, current question, review marks, start time and deadline. A refresh restores the attempt, and if an admin changes the question set mid-attempt, the attempt reconciles to it.
  - The submit confirmation shows total, answered, unanswered and marked counts and requires an explicit acknowledgement.
  - A client-side lock blocks duplicate clicks. If the network drops or the server errors, the attempt enters an "uncertain" state and **checks with the server before allowing a resubmit**, because the backend saves the row before calling evaluation-service.
  - Responsive: sticky timer and submit on mobile, a bottom action bar and a palette sheet.
- **My examinations:** attempts in progress on this device (resume or discard) and server-recorded submissions.
- **Results:** latest-result score card, performance summary, score history chart (when there are at least 2 evaluated results) and a full history table. Total marks are matched from the exam only when the exam still exists. **No percentages or question feedback**, because the backend doesn't store them.

### Cross-cutting
Loading skeletons, empty states, error states with retry and HTTP status on every page; toasts only after confirmed success; collapsible sidebar and mobile drawer; breadcrumbs; route-level code splitting; reduced-motion support.

## What's backend-supported vs. frontend-only

| Capability | Status |
|---|---|
| Login, exam CRUD, question create/list, submission create/list/filter, evaluation list/get | **Backend-supported**, fully wired |
| Role routing, palette, review marks, local persistence, countdown, auto-submit attempt, duplicate-click lock, submission reconciliation, answer review tally | **Frontend-only** (enhancements on top of the API) |
| Candidate identity (`studentId`) | **Interim:** derived from the username; needs a user-ID claim (E3) |
| Hiding `correctAnswer` from students | **Partial:** stripped in the client; the API still sends it (E1) |
| Real scoring | **Not available:** the backend sends a fixed score of 85 (E2) |
| Question edit/delete, scheduling, server timing, auto-save, registration, notifications, exports | **Needs backend APIs**; see the integration doc |
| Notifications bell | Present and clearly labelled **"Not connected"** |

## Security notes

- **JWT storage:** the auth service returns the token in the response body, so it has to be readable by JavaScript and is stored in Web Storage. **Web Storage isn't protected against XSS.** Mitigations: no `dangerouslySetInnerHTML` anywhere (all user content renders as text), a strict CSP from Nginx (`script-src 'self'`), a 1-hour token lifetime and logout on expiry. The real fix is an HttpOnly cookie (E10).
- **Client checks are UX only.** Every request is authorised by the services' Spring Security configs. Gaps found there (F2, F4, F7 in the integration doc) are backend issues that hiding UI can't fix.
- No secrets, keys or credentials in the frontend source.

## Exam timing

The countdown recomputes `deadline − now` on every tick (aligned to the second and recalculated when the tab becomes visible), so background-tab throttling and sleep don't cause drift. The deadline is fixed when the student presses **Start** and saved with the attempt.

**Limitations, stated plainly:**
- The deadline lives in the browser. A candidate could change the clock or storage. **Only a server-side session (E5) can enforce time limits.**
- Auto-submit runs when the timer reaches zero *while the page is open*. If the browser is closed or offline at the deadline, nothing is submitted until the candidate returns, and then the saved answers are submitted.
- True duplicate protection needs an idempotency key on the backend (E6). The client lock and reconciliation reduce, but can't eliminate, duplicates.

## Architecture

```
src/
  components/
    ui/            shadcn-style primitives (button, dialog, select, table, …)
    common/        page header, states, stat card, badges, data-table helpers
    layout/        app shell (sidebar, top bar, breadcrumbs), navigation config
    exams/ questions/ examination/ charts/ forms/
  config/          runtime/build-time env resolution
  context/         AuthProvider
  features/examination/  attempt storage, reducer, countdown, session/submission state machine
  hooks/           TanStack Query hooks, table state, debounce
  lib/             query client + query keys + retry policy
  pages/           auth/, admin/, student/, system/
  routes/          router + role guards
  schemas/         Zod form schemas
  services/        api client & errors, auth, exams, questions, submissions, evaluations
  types/           api.ts (wire DTOs) and domain.ts (view models)
  utils/           formatting, answers serialisation, params
  test/            MSW backend mock, test setup, render helper
```

API types (`types/api.ts`), view models (`types/domain.ts`, e.g. `CandidateQuestion` without `correctAnswer`), form models (`schemas/`), exam state (`features/examination/attemptStorage.ts`) and auth state (`context/AuthContext.tsx`) are kept separate.

### Load-conscious behaviour
- TanStack Query caching: lists are stale after 30 s, question sets after 5 min; nothing refetches on window focus; exam detail pages are seeded from the list cache.
- Retries only for network or timeout errors, with exponential backoff and jitter. **Mutations, especially submissions, are never retried automatically.**
- Debounced search, request cancellation through `AbortSignal`, no polling (one delayed evaluation re-check after submitting, then manual "Check again").
- The exam timer re-renders only itself; palette and options are memoised.
- Lazy-loaded routes, with charts in a separate chunk.

These keep the client from adding unnecessary load. They don't make the backend scale.

## Testing

```bash
npm test
```

There are 43 tests across 4 suites. MSW handlers in `src/test/server.ts` reproduce the backend's actual contracts: routes, role checks, 500-for-missing-record, plain-text delete response, and evaluation created on submission.

- **Units:** JWT decoding and expiry, candidate ID derivation, answer serialisation, `correctAnswer` stripping, attempt reducer and palette states, question-set reconciliation, timer phases, date parsing, error classification.
- **Authentication:** successful login (admin and student), invalid credentials (username kept, password cleared), validation without an API call, network failure, role-based redirects, expired stored token, logout on 401, `Authorization: Bearer` header.
- **Administrator:** exam list with counts, create (validation and exact POST body), create failure keeps input, edit (PUT body), delete with confirmation, 500 treated as not found, question creation (exact POST body), submissions with Pass/Pending, submission detail and answer review, evaluations and `GET /evaluations/{id}`.
- **Student:** exam listing and empty state, navigation, answer selection, review marks, local persistence with no `correctAnswer`, restore after reload, submit confirmation counts, exact POST body, **duplicate-click prevention (exactly 1 POST)**, recovery after a 500-after-save, a 403 surfaced as not recorded, countdown phases and expiry including a simulated throttled tab, results by student ID with per-submission evaluations.

## Production deployment

### Docker

```bash
docker build -t eduassess-frontend .
# Option A: browser calls the gateway directly (gateway CORS allows it)
docker run -p 3000:80 -e API_BASE_URL=https://api.your-institution.edu eduassess-frontend
# Option B: same-origin proxy through Nginx (no CORS)
docker run -p 3000:80 -e API_UPSTREAM=http://api-gateway:8000 eduassess-frontend
```

The image is a multi-stage build: Node builds, then Nginx serves. Nginx provides:
- SPA fallback (`try_files … /index.html`), so deep links like `/student/results` work.
- Long-term caching for fingerprinted `/assets/*`; `no-store` for `config.js`; `no-cache` for `index.html`.
- Security headers: CSP (with the API origin added to `connect-src` at start-up), `X-Frame-Options: DENY`, `nosniff`, Referrer-Policy and Permissions-Policy.
- `/healthz` for container health checks.

See `docker-compose.example.yml` for running it next to the backend.

### Static hosting (without Docker)

```bash
VITE_API_BASE_URL=https://api.your-institution.edu npm run build
```

Upload `dist/`, configure the host to rewrite unknown paths to `/index.html`, and serve `config.js` with `Cache-Control: no-store`. You can also edit `dist/config.js` after the build to point at a different gateway.

### Checklist
1. The backend is running behind HTTPS, and the gateway is reachable from browsers (or from Nginx, for option B).
2. Restrict the gateway's CORS to your frontend's origin in production (`CorsConfig` currently allows `*`).
3. Set `API_BASE_URL` or `API_UPSTREAM`.
4. Check `/healthz`, sign in as each role, and run one complete exam end to end.
