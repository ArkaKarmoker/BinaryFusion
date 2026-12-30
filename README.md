<p align="center">
  <img src="frontend/public/images/logo-dark.png" alt="BinaryFusion Logo" width="96" />
</p>

<h1 align="center">BinaryFusion v2</h1>

<p align="center">
  <strong>Institutional-Grade AI Trading Signal SaaS</strong><br />
  Decoupled Next.js (TypeScript) + Django REST Framework + PostgreSQL + Redis + Docker
</p>

---

## Architecture Overview

```mermaid
flowchart LR
    User["Trader / Admin Browser"] --> Vercel["Next.js App Router (Vercel)<br/>TypeScript · shadcn/ui · TradingView Charts<br/>Same-Origin HttpOnly BFF Proxy"]
    Vercel -->|"Bearer JWT + Idempotency-Key"| Render["Django 5.2 + DRF (Render Docker)<br/>8-Indicator Engine · drf-spectacular · Unfold Admin"]
    Render --> PG[("Supabase PostgreSQL<br/>Row-Level Locks + Indexes")]
    Render --> Redis[("Upstash Redis<br/>OHLCV Cache + Rate Limit")]
    Render --> Storage["Supabase Storage<br/>Profile Media (S3)"]
    Render --> Market["Binance REST + Yahoo Finance<br/>+ Forex Factory (curl_cffi)"]
    Render --> Pay["NOWPayments HMAC-SHA512 IPN<br/>+ Gmail SMTP + Gemini AI"]
    Cron["GitHub Actions Daily Cron"] -->|"X-Cron-Secret"| Render
    Uptime["UptimeRobot (10-14m)"] -->|"/api/health/"| Render
```

---

## Tech Stack

| Layer | Technology |
|---|---|
| **Frontend** | Next.js (App Router), TypeScript, Tailwind CSS v4, shadcn/ui patterns, Lucide Icons, `next-themes`, TanStack Query v5, TradingView `lightweight-charts`, Tiptap, Sonner, `jsPDF` |
| **Auth Bridge** | Next.js BFF Route Handlers (`/api/auth/*`, `/api/proxy/*`) storing JWTs strictly in `HttpOnly`, `SameSite=Lax`, `Secure` cookies (cross-domain Safari/Brave safe, zero XSS token exposure) |
| **Backend** | Python 3.12, Django 5.2, Django REST Framework (DRF), SimpleJWT (rotation + blacklist), `drf-spectacular` (OpenAPI 3.1 + Swagger UI), `django-unfold` (modern admin), `nh3` (HTML sanitizer) |
| **Database & Cache** | PostgreSQL (`psycopg[binary]` v3, Supabase PgBouncer-compatible) + Redis (`django-redis`, Upstash-ready, graceful `LocMemCache` fallback) |
| **Trading Engine** | Vectorized NumPy/Pandas 8-indicator consensus (`RSI`, `MACD`, `Bollinger Bands`, `ADX`, `Stochastic`, `EMA 10/20`, `ATR`, `Ichimoku Cloud`), multi-timeframe (`5m`, `15m`, `1h`), ATR `1.5x SL / 2.0x TP`, Neutral Shield (0 token burned on tie), optional Gemini AI reasoning |
| **Payments & Financial Safety** | `transaction.atomic()` + `select_for_update()` row-level locking, `Idempotency-Key` support, NOWPayments HMAC-SHA512 idempotent IPN webhook, Manual Binance Pay verification |
| **DevOps & CI/CD** | Docker & Docker Compose, Render Blueprint (`render.yaml`), GitHub Actions CI (`ruff`, `pytest`, `tsc`, `next build`), GitHub Actions Daily Cron, Sentry |

---

## Demo Accounts (Seeded Automatically)

Run `python manage.py seed_demo_data` (or use the one-click Quick-Fill buttons on `/login`):

| Role | Username | Email | Password |
|---|---|---|---|
| **Demo User** | `trader` | `trader@binaryfusion.trade` | `Trader@1234` |
| **Demo Admin** | `admin` | `admin@binaryfusion.trade` | `Admin@1234` |

---

## Local Development

### Option 1: Docker Compose (PostgreSQL + Redis + DRF + Next.js)
```bash
docker compose up --build
```
- **Frontend:** http://localhost:3000
- **Backend API & Swagger Docs:** http://localhost:8000/api/docs/
- **Health Probe (DB + Redis):** http://localhost:8000/api/health/
- **Django Unfold Admin:** http://localhost:8000/admin/

### Option 2: Direct Local Run (Zero External Dependencies)

**1. Backend:**
```bash
cd backend
python -m venv .venv
# Windows PowerShell: .\.venv\Scripts\Activate.ps1
# macOS / Linux:      source .venv/bin/activate
pip install -r requirements.txt
python manage.py migrate
python manage.py seed_demo_data
python manage.py runserver 8000
```

**2. Frontend:**
```bash
cd frontend
npm install
npm run dev
```

Open **http://localhost:3000**.

---

## 100% Free Production Deployment Guide

1. **Database & Media (Supabase Free):**
   - Create a Supabase project → copy the **Shared Pooler (IPv4)** PostgreSQL connection string as `DATABASE_URL`.
   - *(Optional)* Create a public bucket `binaryfusion-media` in Supabase Storage and set the S3 keys for persistent avatars.
2. **Cache (Upstash Redis Free):**
   - Create an Upstash Redis database → copy the `rediss://...` URL as `REDIS_URL`.
3. **Backend (Render Free — Reuse `binaryfusion.onrender.com`):**
   - Point your existing Render Web Service (`binaryfusion`) to Docker (`./backend/Dockerfile`, context `./backend`), health check `/api/health/`, and set env vars from `render.yaml`.
   - Any visitor opening legacy `https://binaryfusion.onrender.com` or `/app/` is automatically **302-redirected** to your Vercel frontend!
4. **Frontend (Vercel Hobby Free):**
   - Import the repo on Vercel with Root Directory = `frontend`.
   - Set Environment Variables:
     - `BACKEND_API_URL=https://binaryfusion.onrender.com`
     - `NEXT_PUBLIC_API_DOCS_URL=https://binaryfusion.onrender.com/api/docs/`
5. **Keep-Alive & Daily Jobs (100% Free):**
   - Add `https://binaryfusion.onrender.com/api/health/` to **UptimeRobot** (10–14 min interval).
   - Add `BACKEND_URL` and `CRON_SECRET_TOKEN` in **GitHub → Settings → Secrets → Actions** so `.github/workflows/cron.yml` syncs the Economic Calendar and processes subscription renewals daily.

---

## Running Tests & Quality Checks

```bash
# Backend
cd backend
ruff check .
pytest -q

# Frontend
cd frontend
npm run typecheck
npm run build
```
