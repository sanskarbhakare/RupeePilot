# RupeePilot — Proactive Indian Personal Finance Co-Pilot (AWS Serverless)

**Built for the Campus to Cloud Hackathon (Techfest IIT Bombay × AWS)**  
A desktop-first Indian personal-finance web application and 100% AWS Free-Tier serverless backend where **deterministic JavaScript computes every rupee figure** and **Amazon Bedrock (Converse API)** only explains verified numbers — with an automatic offline fallback so live demos never break.

> **Documentation:**  
> - [`docs/IDEA_BRIEF.md`](./docs/IDEA_BRIEF.md) — 1-page Hackathon Idea Brief & 3-Minute Demo Script  
> - [`DEPLOY.md`](./DEPLOY.md) — Step-by-Step AWS SAM + Amplify Free-Tier Deployment Guide & AWS Build Summary  
> - [`docs/AI_LOGIC.md`](./docs/AI_LOGIC.md) — Grounded-AI & Hallucination Verification Design Brief  

---

## Key Features

- **Dedicated Login Personas:** Select **Student (`₹15,000/mo`)**, **Newly Married (`₹1,20,000/mo`)**, or **Family (`₹1,50,000/mo`, with editable child school-fee entries)** on the login page; the chosen persona stays locked across every screen until clicking **Change Profile**.
- **Monthly Summary:** Payday Allocator (`Needs / Wants / Yearly Sinking Fund / Save & Invest` summing strictly to income), real-time **Safe-to-Spend Today** counter, editable fixed bills & expense log, and 80%/100% budget alerts.
- **Smart Advice:** Live 0–100 Financial Health Score across 5 deterministic checks, exact **How Much to Spend vs. Save** rupee targets, and a **Where to Invest** allocation mapped to official Government schemes & SEBI mutual-fund categories.
- **12-Month Yearly Bills Planner:** Editable upcoming fee/festival/insurance spikes with automatic monthly sinking-fund calculations.
- **Save & Invest + Category-Only Research Database:** 6-month emergency fund tracker, 1/3/5/10-year SIP growth simulator, and profile-specific Indian investment databases containing **zero commercial AMC or broker bias** (official India Post/RBI/PFRDA/SEBI category data only).
- **Grounded Co-Pilot Drawer (Amazon Bedrock Converse):** Evaluates affordability, hidden **No-Cost EMI** costs (forfeited cash discount + processing fee + 18% GST on interest), and goals with expandable **Verified Engine Numbers**.

---

## Quick Start (Local Development & Tests)

```bash
npm install
npm run test      # Runs the full Vitest suite (engine, advisor, database, schema, intents, verifier, backend)
npm run lint      # TypeScript strict type-check (tsc --noEmit)
npm run build     # Production Vite bundle into dist/
npm run dev       # Starts local server on http://localhost:3000
```

---

## AWS Serverless Architecture (Free Tier)

| Layer | AWS Service | Local / Automatic Offline Fallback |
| :--- | :--- | :--- |
| **Frontend Hosting** | **AWS Amplify Hosting** (`amplify.yml`, Vite build -> `dist/`) | Local Vite preview (`npm run dev`) |
| **API Layer** | **Amazon API Gateway (HTTP API)** with CORS allowlist + throttling (`10 req/s`, burst `20`) | Disabled when `VITE_API_URL` is blank |
| **Compute** | **AWS Lambda (Node.js 20, ARM64, ESM)** — 5 handlers bundled via `esbuild` sharing `src/engine/finance.js` | Identical pure ESM `src/engine/finance.js` in browser |
| **Database** | **Amazon DynamoDB** (`FinCopilot` single table, On-Demand `PAY_PER_REQUEST`, zero idle cost) | Seeded immutable profiles in `src/data/personas.js` |
| **Grounded AI** | **Amazon Bedrock (Converse API)** with server-side engine reconciliation, 6s timeout, SHA-256 warm-Lambda cache, and numeric output verification (`src/copilot/verify.js`) | Deterministic grounded template renderer (`src/copilot/templates.js`) — **zero hardcoded rupees** |
| **Observability & Cost** | **Amazon CloudWatch** (structured zero-PII latency/token logs) + **AWS Budgets** (₹500 / $6 USD monthly alert) | Browser console free of secrets or telemetry clutter |

---

## Built-In Demo Safety Controls

- **Automatic Failover:** If `VITE_API_URL` is unset, Bedrock times out (>6s Lambda / >8s client), or the API returns `{ fallback: true }`, the UI silently serves the verified deterministic local engine answer — never an HTTP 500 or blank screen.
- **Instant Toggle (`D` × 3):** Press `D` three times outside text inputs anywhere in the app to toggle between **AWS Bedrock** and **Offline Demo Mode**.
- **URL Override:** Append `?demo=1` to force offline deterministic mode for zero-risk stage demos.

---

## Repository Structure

```text
├── amplify.yml                    # AWS Amplify CI/CD build spec (npm install -> test -> build)
├── template.yaml                  # AWS SAM template (HTTP API, 5 Lambdas, DynamoDB, Bedrock IAM, ₹500 Budget)
├── backend/src/
│   ├── handlers/                  # getPersonas, getPersonaById, updateIncome, addExpense, copilot (Bedrock Converse)
│   └── lib/                       # DynamoDB client + strict payload validation & server-side math reconciliation
├── scripts/seed.mjs               # Idempotent DynamoDB seeder for personas + investment databases
├── src/
│   ├── engine/finance.js          # Pure zero-dependency ESM rupee math (shared by browser & Lambda)
│   ├── engine/advisor.js          # Pure deterministic Financial Health, Save/Spend & Where-to-Invest engine
│   ├── copilot/                   # Intent detector, Hinglish parsers, fact-sheet scenarios, verifier, templates
│   ├── data/                      # Validated persona seeds + category-only/Govt investment research databases
│   ├── services/api.js            # AWS HTTP API client + automatic offline deterministic fallback
│   └── components/                # TopBar (locked persona badge), MonthlyOverview, SmartAdvice, YearlyPlanner, Investments, CopilotDrawer
├── tests/                         # Vitest suite (finance, advisor, database, schema, intent, copilot, backend)
├── docs/IDEA_BRIEF.md             # 1-page Hackathon Idea Brief & 3-minute demo script
├── docs/AI_LOGIC.md               # Grounded-AI architecture & numeric verification brief
└── DEPLOY.md                      # End-to-end AWS deployment & curl verification guide
```
