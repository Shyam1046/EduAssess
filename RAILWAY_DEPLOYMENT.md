# Deploying EduAssess on Railway

This repository is structured as **7 independent services** (6 Spring Boot microservices + 1 React/Nginx frontend), each with its own `Dockerfile`, `.dockerignore`, and `railway.json` inside its folder.

---

## 1. PostgreSQL Setup on Railway

Add **4 PostgreSQL services** in your Railway project (or 1 PostgreSQL service with 4 separate databases):
- `postgres-auth` (`sdp_auth`)
- `postgres-exam` (`sdp_exam`)
- `postgres-submission` (`sdp_submission`)
- `postgres-evaluation` (`sdp_evaluation`)

> If you use a single PostgreSQL service, create the databases `sdp_auth`, `sdp_exam`, `sdp_submission`, and `sdp_evaluation` in it, and set `PGDATABASE` explicitly on each service instead of referencing `${{Postgres.PGDATABASE}}`.

---

## 2. Create Each Service from GitHub

In your Railway project, click **New → GitHub Repo → `Shyam1046/EduAssess`** for each service below and set its **Root Directory** (Settings → Source → Root Directory):

| # | Railway Service Name | Root Directory | Public Domain Needed? |
|---|---|---|---|
| 1 | `eureka-server` | `eureka-server` | Optional (internal or view dashboard) |
| 2 | `auth-service` | `auth-service` | No (private network only) |
| 3 | `exam-service` | `exam-service` | No (private network only) |
| 4 | `evaluation-service` | `evaluation-service` | No (private network only) |
| 5 | `submission-service` | `submission-service` | No (private network only) |
| 6 | `api-gateway` | `api-gateway` | **Yes** (Generate Domain) |
| 7 | `frontend` | `Frontend` | **Yes** (Generate Domain) |

---

## 3. Environment Variables per Service

Use a single shared `JWT_SECRET` across `auth-service`, `exam-service`, `submission-service`, and `evaluation-service` (minimum 32 characters for HS256).

### 1) `eureka-server`
```env
PORT=8761
EUREKA_HOSTNAME=eureka-server.railway.internal
```

### 2) `auth-service`
```env
PORT=8001
EUREKA_URL=http://eureka-server.railway.internal:8761/eureka/
EUREKA_PREFER_IP=false
EUREKA_HOSTNAME=auth-service.railway.internal
JWT_SECRET=replace-with-a-strong-32-plus-char-secret-key
PGHOST=${{postgres-auth.PGHOST}}
PGPORT=${{postgres-auth.PGPORT}}
PGDATABASE=${{postgres-auth.PGDATABASE}}
PGUSER=${{postgres-auth.PGUSER}}
PGPASSWORD=${{postgres-auth.PGPASSWORD}}
```

### 3) `exam-service`
```env
PORT=8002
EUREKA_URL=http://eureka-server.railway.internal:8761/eureka/
EUREKA_PREFER_IP=false
EUREKA_HOSTNAME=exam-service.railway.internal
JWT_SECRET=replace-with-a-strong-32-plus-char-secret-key
PGHOST=${{postgres-exam.PGHOST}}
PGPORT=${{postgres-exam.PGPORT}}
PGDATABASE=${{postgres-exam.PGDATABASE}}
PGUSER=${{postgres-exam.PGUSER}}
PGPASSWORD=${{postgres-exam.PGPASSWORD}}
```

### 4) `evaluation-service`
```env
PORT=8004
EUREKA_URL=http://eureka-server.railway.internal:8761/eureka/
EUREKA_PREFER_IP=false
EUREKA_HOSTNAME=evaluation-service.railway.internal
JWT_SECRET=replace-with-a-strong-32-plus-char-secret-key
PGHOST=${{postgres-evaluation.PGHOST}}
PGPORT=${{postgres-evaluation.PGPORT}}
PGDATABASE=${{postgres-evaluation.PGDATABASE}}
PGUSER=${{postgres-evaluation.PGUSER}}
PGPASSWORD=${{postgres-evaluation.PGPASSWORD}}
```

### 5) `submission-service`
```env
PORT=8003
EUREKA_URL=http://eureka-server.railway.internal:8761/eureka/
EUREKA_PREFER_IP=false
EUREKA_HOSTNAME=submission-service.railway.internal
JWT_SECRET=replace-with-a-strong-32-plus-char-secret-key
PGHOST=${{postgres-submission.PGHOST}}
PGPORT=${{postgres-submission.PGPORT}}
PGDATABASE=${{postgres-submission.PGDATABASE}}
PGUSER=${{postgres-submission.PGUSER}}
PGPASSWORD=${{postgres-submission.PGPASSWORD}}
```

### 6) `api-gateway`
Generate a public domain in Railway (e.g. `https://api-gateway-production-xxxx.up.railway.app`):
```env
PORT=8000
EUREKA_URL=http://eureka-server.railway.internal:8761/eureka/
EUREKA_PREFER_IP=false
EUREKA_HOSTNAME=api-gateway.railway.internal
APP_CORS_ALLOWED_ORIGIN_PATTERNS=https://*.up.railway.app,http://localhost:*
```
> If you attach a custom domain to the frontend, add it to `APP_CORS_ALLOWED_ORIGIN_PATTERNS` (comma-separated).

### 7) `frontend`
Generate a public domain in Railway and set `API_BASE_URL` to your `api-gateway` public URL (with `https://` and no trailing slash):
```env
API_BASE_URL=https://${{api-gateway.RAILWAY_PUBLIC_DOMAIN}}
```
*(Alternatively, if `api-gateway` stays private, leave `API_BASE_URL` empty and set `API_UPSTREAM=http://api-gateway.railway.internal:8000` with `NGINX_RESOLVER=[fd12::10]` so Nginx proxies `/api/*` directly.)*

---

## 4. Startup & Verification Order
1. Deploy PostgreSQL database(s) and `eureka-server` first.
2. Deploy `auth-service`, `exam-service`, `evaluation-service`, and `submission-service`.
3. Deploy `api-gateway`, then `frontend`.
4. Note that on the first boot against a fresh `sdp_auth` database, `auth-service`'s `DataInitializer` automatically seeds:
   - Admin: `admin` / `admin123`
   - Students: `student` / `student123`, `student1`–`student3` / `pass123`, `alice` / `alice123`, `bob` / `bob123`
