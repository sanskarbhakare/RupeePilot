# RupeePilot — Indian Personal Finance Co-Pilot

A desktop-first Indian personal finance web app and serverless AWS backend where **deterministic JavaScript computes every rupee figure** and the AI layer only explains verified facts.

## Quick Start (100% Local, Zero Backend Required)

```bash
npm install
npm run test      # Runs the full Vitest suite (engine, schema, parsers, intents, verification, backend)
npm run dev       # Starts Vite on http://localhost:3000
npm run build     # Production build into dist/
```

## What's Mocked vs. Live

| Layer | Default Local Mode (`DEMO_MODE`) | Live AWS Mode (`VITE_API_URL` set) |
| :--- | :--- | :--- |
| Personas & Goals | Seeded in `src/data/personas.js` (Student, Newly Married, Family) | DynamoDB `FinCopilot` single table via HTTP API |
| Income & Expense Edits | Instant in-memory React Context updates | Synced via `PUT /personas/{id}/income` & `POST /personas/{id}/expenses` |
| Finance Math | Pure ESM `src/engine/finance.js` | Identical `src/engine/finance.js` bundled into AWS Lambda |
| Co-Pilot Answers | Grounded template renderer (`src/copilot/templates.js`) using live engine outputs — **zero hardcoded rupees** | Amazon Bedrock Converse API with server-side engine reconciliation + numeric output verification (`src/copilot/verify.js`) |

## Hidden Demo Controls

- **Press `D` three times** (outside text inputs) anywhere in the app to toggle between `Demo mode` and `Live` mode.
- Append `?demo=1` to the URL to force offline `DEMO_MODE` for zero-risk stage demos.
- If the live API times out (>8s client / >6s Bedrock) or returns `{ fallback: true }`, the UI switches silently to `DEMO_MODE` so the demo can never crash.

## Architecture Highlights

- **`src/engine/finance.js`**: Pure zero-dependency ESM rupee math (`formatINR`, `allocate`, `safeToSpend`, `yearlyPlan`, `emi`, `noCostEmiAnalysis`, `affordability`, `sipProjection`, `emergencyFund`).
- **`src/data/schema.js` & `src/data/personas.js`**: Validated immutable persona schema + realistic Indian household seed data.
- **`src/copilot/`**: Shared intent detector, Indian/Hinglish amount & duration parsers, scenario FACT_SHEET engine, anti-injection prompt builder, numeric output verifier, deterministic templates, and end-to-end pipeline.
- **`template.yaml` & `backend/`**: AWS SAM serverless deployment (DynamoDB On-Demand, HTTP API, 5 Node.js 20 ESM Lambdas, Amazon Bedrock Converse, AWS Budgets ₹500 guardrail).

See [`DEPLOY.md`](./DEPLOY.md) for AWS deployment steps and [`docs/AI_LOGIC.md`](./docs/AI_LOGIC.md) for the grounded-AI design brief.
