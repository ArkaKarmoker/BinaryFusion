<div align="center">
  <img src="frontend/public/images/logo-dark.png" alt="BinaryFusion Logo" width="72" />
  <h1>BinaryFusion</h1>
  <p><strong>Multi-Asset Trading Analytics SaaS</strong> — Decoupled Next.js (TypeScript) &amp; Django REST Framework platform with vectorized technical consensus, TradingView charts, atomic crypto billing, and a full Admin Operations Console.</p>

  <p>
    <a href="https://binaryfusion.vercel.app"><img src="https://img.shields.io/badge/Live%20App-binaryfusion.vercel.app-000000?style=flat-square&logo=vercel" alt="Live App" /></a>
    <a href="https://binaryfusion.onrender.com/api/docs/"><img src="https://img.shields.io/badge/API%20Docs-OpenAPI%203.1-0f172a?style=flat-square&logo=swagger" alt="Swagger Docs" /></a>
    <a href="https://github.com/ArkaKarmoker/BinaryFusion/actions/workflows/ci.yml"><img src="https://github.com/ArkaKarmoker/BinaryFusion/actions/workflows/ci.yml/badge.svg" alt="CI Status" /></a>
    <img src="https://img.shields.io/badge/Django-5.2%20DRF-092e20?style=flat-square&logo=django" alt="Django 5.2" />
    <img src="https://img.shields.io/badge/Next.js-16%20TypeScript-111827?style=flat-square&logo=nextdotjs" alt="Next.js 16" />
    <img src="https://img.shields.io/badge/PostgreSQL%20%2B%20Redis-Supabase%20%2F%20Upstash-1e293b?style=flat-square&logo=postgresql" alt="PostgreSQL + Redis" />
  </p>

  <p>
    <a href="https://binaryfusion.vercel.app"><strong>Launch Live App</strong></a> ·
    <a href="https://binaryfusion.onrender.com/api/docs/">API Docs</a> ·
    <a href="https://binaryfusion.onrender.com/api/health/">Health Probe</a> ·
    <a href="#quick-start">Quick Start</a>
  </p>
</div>

---

## Live Demo & Sandbox

Try the deployed application directly at **[binaryfusion.vercel.app](https://binaryfusion.vercel.app/login)** using the one-click demo buttons:

| Role | Username | Email | Password |
| :--- | :--- | :--- | :--- |
| **Demo User** | `trader` | `trader@binaryfusion.trade` | `Trader@1234` |
| **Demo Admin** | `admin` | `admin@binaryfusion.trade` | `Admin@1234` |

> **Demo Sandbox Protection:** Shared demo accounts run with anti-destruction guards (credentials, core records, and global billing config cannot be vandalized) and **auto-reset atomically every hour** while preserving real user signups.

---

## Core Engineering Highlights

- **Vectorized Technical Analysis Engine:** NumPy/Pandas 8-indicator consensus (`RSI`, `MACD`, `EMA 10/20`, `Bollinger Bands`, vectorized `Wilder ADX`, `Stochastic`, `Ichimoku Cloud`, `ATR`) across Forex, Crypto, Stocks, Indices, and Commodities (`5m`, `15m`, `1h`) with calibrated `1.5x SL / 2.0x TP` levels, Neutral Shield (0 token burn on ties), and optional Gemini AI synthesis.
- **Interactive Market Terminal:** 500-candle TradingView `lightweight-charts` with EMA overlays, synced `RSI (14)` sub-pane, multi-source Redis-cached OHLCV feeds (Binance + Yahoo Finance), curated asset search, and live Forex Factory Economic Calendar.
- **Same-Origin HttpOnly BFF Security:** Next.js Route Handlers (`/api/auth/*`, `/api/proxy/*`) store SimpleJWT tokens exclusively in `HttpOnly`, `SameSite=Lax`, `Secure` cookies with automatic refresh rotation, Google OAuth2 audience verification, real client IP forwarding, and global + scoped Redis rate limiting.
- **Atomic Fintech Billing:** PostgreSQL `transaction.atomic()` + `select_for_update()` row-level locking, `Idempotency-Key` deduplication, HMAC-SHA512 verified NOWPayments IPN webhooks, manual Binance Pay verification, PDF receipts, real-time auto-refill, and just-in-time + scheduled subscription expiry sweeps.
- **Full Admin Operations Console:** 8-module console (`Overview`, `Deposits & Billing`, `Traders`, `Analyses Log`, `Economic Calendar`, `Support Tickets`, `Newsletter`, `Platform Settings`) with CSV exports, `Ctrl+K` command palette, and RBAC enforcement.
- **Automated Cloud Operations:** Dockerized backend on Render, Next.js on Vercel, Supabase PostgreSQL + S3 avatar storage, Upstash TLS Redis, and GitHub Actions CI + scheduled daily/hourly cron workflows.

---

## Architecture

```mermaid
flowchart LR
    Browser["Trader / Admin Browser"] --> Vercel["Next.js 16 + BFF Proxy (Vercel)<br/>HttpOnly JWT · TradingView Charts"]
    Vercel -->|"Bearer JWT + Idempotency-Key"| Render["Django 5.2 DRF (Render Docker)<br/>8-Indicator Engine · OpenAPI 3.1"]
    Render --> Supabase[("Supabase PostgreSQL + S3<br/>Row-Level Locks · Media CDN")]
    Render --> Upstash[("Upstash Redis (TLS)<br/>OHLCV Cache · Rate Limits")]
    Render --> Feeds["Binance · Yahoo Finance<br/>Forex Factory · NOWPayments · Gemini"]
    Actions["GitHub Actions Cron"] -->|"X-Cron-Secret"| Render
```

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4, shadcn/ui (Radix), TanStack Query v5, TradingView `lightweight-charts`, Motion, Tiptap, `jsPDF` |
| **Backend** | Python 3.12, Django 5.2, Django REST Framework, SimpleJWT (rotation + blacklist), `drf-spectacular`, `django-unfold`, `nh3`, `curl_cffi`, Gunicorn, WhiteNoise |
| **Data & Engine** | PostgreSQL (`psycopg` v3, PgBouncer-safe), Redis (`django-redis`), Supabase S3 (`django-storages`), NumPy, Pandas, `yfinance`, `yahooquery`, Google Gemini |
| **DevOps & QA** | Docker, Docker Compose, Render, Vercel, GitHub Actions (CI + Daily/Hourly Crons), `pytest`, `ruff`, ESLint |

---

## Project Structure

```text
BinaryFusion/
├── .github/workflows/   # CI checks, daily calendar/expiry cron, hourly demo reset
├── backend/
│   ├── config/          # Settings, URLs, cache helpers, health probe
│   ├── accounts/        # Auth, Google OAuth, profiles, RBAC, Demo Sandbox engine
│   ├── billing/         # Atomic wallet, subscriptions, NOWPayments HMAC IPN
│   ├── predictor/       # Vectorized indicator engine, market feeds, calendar sync
│   ├── support/         # Sanitized support ticketing
│   └── tests/           # 19 pytest integration & security tests
├── frontend/
│   └── src/
│       ├── app/         # Landing, Terminal, Dashboard, Admin Console, BFF API routes
│       ├── components/  # Charts, Calendar, Command Palette, shadcn/ui primitives
│       └── lib/         # API client, BFF cookie helpers, types, PDF utils
├── docker-compose.yml   # Full-stack local development
└── render.yaml          # Render Docker deployment blueprint
```

---

## Quick Start

### Option 1 — Docker Compose
```bash
docker compose up --build
```
- **App:** http://localhost:3000 · **API Docs:** http://localhost:8000/api/docs/ · **Health:** http://localhost:8000/api/health/

### Option 2 — Local Development
```bash
# 1. Backend (runs on SQLite + LocMemCache out of the box)
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1   # macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
python manage.py migrate
python manage.py seed_demo_data
python manage.py runserver 8000

# 2. Frontend (in a second terminal)
cd frontend
npm install
cp .env.example .env.local
npm run dev
```

---

## Production Deployment ($0/mo Stack)

1. **Database & Media (Supabase):** Create a project, copy the **Shared Pooler (IPv4)** `DATABASE_URL`, and optionally create a public `binaryfusion-media` S3 bucket (`USE_S3_STORAGE=True`).
2. **Cache (Upstash Redis):** Copy the TLS `rediss://...` URL as `REDIS_URL`.
3. **Backend (Render Docker):** Deploy from `backend/` using [backend/Dockerfile](backend/Dockerfile), health check `/api/health/`, and environment variables from [backend/.env.example](backend/.env.example) (`DJANGO_DEBUG=False`).
4. **Frontend (Vercel):** Import repo with Root Directory = `frontend`, and configure `BACKEND_API_URL`, `NEXT_PUBLIC_API_DOCS_URL`, and optional `NEXT_PUBLIC_GOOGLE_CLIENT_ID` ([frontend/.env.example](frontend/.env.example)).
5. **Automation (GitHub Secrets):** Add `BACKEND_URL` and `CRON_SECRET_TOKEN` in **Settings → Secrets → Actions** to enable daily calendar/subscription jobs and hourly demo resets.

---

## Quality & Tests

```bash
# Backend lint & test suite (19 tests)
cd backend && ruff check . && pytest -q

# Frontend typecheck, lint & production build
cd frontend && npm run typecheck && npm run lint && npm run build
```
