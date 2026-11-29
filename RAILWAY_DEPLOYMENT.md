# Deploying EduAssess on Railway (Free Trial: 5 Services Max)

To fit the entire platform inside Railway's **5-service limit**, the 6 backend microservices are grouped into **3** backend containers alongside **1** PostgreSQL database and **1** Frontend service (**5 services total**):

1. **`Postgres-cinW`** (PostgreSQL Database)
2. **`gateway-eureka`** (`eureka-server` `:8761` + `api-gateway` `:8000`)
3. **`auth-exam`** (`auth-service` `:8001` + `exam-service` `:8002`)
4. **`submission-eval`** (`submission-service` `:8003` + `evaluation-service` `:8004`)
5. **`frontend`** (`Frontend` React + Nginx SPA)

---

## Step 1: Push Your Code to GitHub
```powershell
git add .
git commit -m "Configure 5-service Railway deployment"
git push
```

## Step 2: Keep Only 1 Database (`Postgres-cinW`)
All 4 backend services share this single Postgres instance (`users`, `exam`, `question`, `submission`, `evaluation` tables do not collide).

---

## Step 3: Create the 4 GitHub Services on Railway

### 1) `gateway-eureka`
- **Service Name**: `gateway-eureka`
- **Settings → Source → Root Directory**: *(leave empty)*
- **Settings → Config-as-code → Railway Config File**: `deploy/gateway-eureka/railway.json`
- **Settings → Networking → Public Networking → Generate Domain** (port **`8000`**)
- **Variables → Raw Editor**:
  ```env
  PORT=8000
  EUREKA_HOSTNAME=gateway-eureka.railway.internal
  APP_CORS_ALLOWED_ORIGIN_PATTERNS=https://*.up.railway.app,https://*.vercel.app,http://localhost:*
  ```

### 2) `auth-exam`
- **Service Name**: `auth-exam`
- **Settings → Source → Root Directory**: *(leave empty)*
- **Settings → Config-as-code → Railway Config File**: `deploy/auth-exam/railway.json`
- **Variables → Raw Editor**:
  ```env
  EUREKA_URL=http://gateway-eureka.railway.internal:8761/eureka/
  EUREKA_PREFER_IP=false
  EUREKA_HOSTNAME=auth-exam.railway.internal
  JWT_SECRET=my-super-secret-key-for-eduassess-project-2026
  PGHOST=${{Postgres-cinW.PGHOST}}
  PGPORT=${{Postgres-cinW.PGPORT}}
  PGDATABASE=${{Postgres-cinW.PGDATABASE}}
  PGUSER=${{Postgres-cinW.PGUSER}}
  PGPASSWORD=${{Postgres-cinW.PGPASSWORD}}
  ```

### 3) `submission-eval`
- **Service Name**: `submission-eval`
- **Settings → Source → Root Directory**: *(leave empty)*
- **Settings → Config-as-code → Railway Config File**: `deploy/submission-eval/railway.json`
- **Variables → Raw Editor**:
  ```env
  EUREKA_URL=http://gateway-eureka.railway.internal:8761/eureka/
  EUREKA_PREFER_IP=false
  EUREKA_HOSTNAME=submission-eval.railway.internal
  JWT_SECRET=my-super-secret-key-for-eduassess-project-2026
  PGHOST=${{Postgres-cinW.PGHOST}}
  PGPORT=${{Postgres-cinW.PGPORT}}
  PGDATABASE=${{Postgres-cinW.PGDATABASE}}
  PGUSER=${{Postgres-cinW.PGUSER}}
  PGPASSWORD=${{Postgres-cinW.PGPASSWORD}}
  ```

### 4) `frontend`
- **Service Name**: `frontend`
- **Settings → Source → Root Directory**: `Frontend`
- **Settings → Networking → Public Networking → Generate Domain** (port **`80`**)
- **Variables → Raw Editor**:
  ```env
  API_BASE_URL=https://${{gateway-eureka.RAILWAY_PUBLIC_DOMAIN}}
  ```

---

*(Note: Individual per-service `Dockerfile` and `railway.json` files also remain inside each service folder if you ever upgrade to a paid plan and split into 7 separate services.)*
