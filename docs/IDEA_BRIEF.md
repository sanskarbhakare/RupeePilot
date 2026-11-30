# RupeePilot — 1-Page Idea Brief

**Track:** Campus to Cloud Hackathon (Techfest IIT Bombay × AWS)  
**Target Region:** `ap-southeast-2` (Sydney) · **Stack:** 100% AWS Free Tier Serverless  

---

## 1. The Problem Faced by Indian Households

Most personal-finance apps in India are **backward-looking expense trackers**: they tell you what you already spent last month, after the money is gone. Indian students, newly married couples, and young families face three recurring real-world cash-flow traps that backward trackers fail to prevent:

1. **Invisible Daily Limit:** Users see a bank balance on payday and overspend mid-month because fixed bills and upcoming yearly costs are mixed into one balance.
2. **Predictable Yearly Spikes ("Shock Months"):** Semester fees (Jan/Jul), school admission fees (Apr), insurance renewals, and Diwali/wedding travel arrive like emergencies every year, forcing people onto credit cards or high-cost loans.
3. **Hidden "No-Cost EMI" Traps & Hallucinating AI Advice:** Shoppers see "0% No-Cost EMI" on a ₹35,000 phone without realizing they lose an instant cash discount, pay processing fees, and pay **18% GST on the hidden bank interest**. Meanwhile, generic LLM chatbots routinely hallucinate rupee math or give ungrounded financial tips.

---

## 2. Our Solution: RupeePilot

**RupeePilot** is a **proactive, deterministic-first Indian personal-finance co-pilot** built for three distinct life stages — selected on the dedicated life-stage login page and locked cleanly throughout the workspace:

- **Student (`₹15,000/mo`)** — Semester fees, laptop fund, hostel/mess bills, and small-ticket SIPs starting at ₹100–₹500/mo.
- **Newly Married (`₹1,20,000/mo`)** — Joint household budget, annual travel, health insurance, separate-spouse PPF cap rules, and 50/50 split investing.
- **Family (`₹1,50,000/mo`)** — Editable children's school fees, 6-month emergency backup, Sukanya Samriddhi / Minor PPF / NPS Vatsalya birth-order rules, and education planning.

### Four Core Workspaces + Grounded AI Co-Pilot
1. **Monthly Summary:** Payday Allocator (`Needs / Wants / Yearly Sinking Fund / Save & Invest` summing strictly to income), real-time **Safe-to-Spend Today** counter, editable fixed bills & expense log, and live 80%/100% spending alerts.
2. **Smart Advice:** Deterministic 0–100 Financial Health Score across 5 checks, exact **How Much to Spend vs. Save** rupee targets, and a **Where to Invest** breakdown mapped to official Government/India Post/RBI schemes and SEBI mutual-fund categories (zero commercial AMC or broker bias).
3. **12-Month Yearly Bills Planner:** Visualizes monthly baseline vs. seasonal fee/festival spikes and calculates the exact monthly sinking-fund deduction needed to absorb them debt-free.
4. **Save & Invest + Research Database:** 6-month emergency fund meter, 1/3/5/10-year SIP growth simulator, and a searchable, regulator-cited Indian investment database (category-only & Government schemes).
5. **Grounded AI Co-Pilot (Amazon Bedrock Converse):** Answers plain-English & Hinglish questions (e.g., *"Can I afford a ₹35,000 phone on no-cost EMI?"*) with **zero LLM arithmetic** — every rupee figure is computed deterministically in `src/engine/finance.js`, reconciled on AWS Lambda, passed to Amazon Bedrock Converse solely for explanation, and checked by a numeric hallucination verifier (`src/copilot/verify.js`) before display.

---

## 3. Why AWS (Free Tier Architecture & Cost Guardrails)

| AWS Service | Role in RupeePilot | Free Tier & Cost Discipline |
| :--- | :--- | :--- |
| **AWS Amplify Hosting** | CI/CD build & global CDN hosting for the React + Vite SPA (`amplify.yml`) | Covered under Amplify Free Tier; zero server upkeep |
| **Amazon API Gateway (HTTP API)** | Low-latency routing for 5 REST endpoints with strict CORS & rate throttling (`10 req/s`, burst `20`) | 1M free HTTP API calls/month; throttling prevents abuse |
| **AWS Lambda (Node.js 20, ARM64)** | 5 stateless ESM handlers sharing the exact `src/engine/finance.js` code as the browser | 1M free requests + 400k GB-sec/mo; ARM64 Graviton saves ~20% |
| **Amazon DynamoDB (On-Demand)** | Single-table `FinCopilot` (`PK: PERSONA#<id>`, `SK: PROFILE \| GOAL# \| EXPENSE#`) | Pay-per-request = ₹0 idle cost; idempotent seed script |
| **Amazon Bedrock (Converse API)** | Translates verified server JSON fact sheets into <150-word Indian-formatted explanations | 6s timeout, SHA-256 warm-Lambda cache, automatic offline deterministic fallback (never returns HTTP 500) |
| **CloudWatch + AWS Budgets** | Structured zero-PII latency/token telemetry + automated **₹500 ($6 USD)** monthly spend alert | Hard cost visibility before any unexpected bill |

---

## 4. 3-Minute Live Demo Script

1. **0:00–0:45 (Student — Daily Limit & No-Cost EMI Trap):** Enter on **Student (`₹15,000/mo`)**. Point out Safe-to-Spend Today and click **Ask Co-Pilot: ₹35,000 Phone**. Show the **Not Advisable** verdict, hidden lost cash discount + 18% GST on interest, and expand **See verified engine numbers**.
2. **0:45–1:30 (Persona Comparison via Login Page):** Click **Change Profile** -> sign in as **Newly Married** -> ask the exact same ₹35,000 phone question -> verdict flips to **Comfortable**. Return to login -> sign in as **Family** -> verdict becomes **Tight** because school fees & household bills compress discretionary headroom.
3. **1:30–2:15 (Smart Advice & Yearly Spikes):** Open **Smart Advice** to show the live Financial Health Score, Spend vs. Save rupee split, and category-only Govt/SEBI investment mix. Open **Yearly Bills** to add/edit a spike and watch the monthly sinking deduction recalculate live.
4. **2:15–3:00 (AWS Architecture & Resilience):** Open **Save & Invest** (6-month emergency fund + 10 Govt & SEBI child schemes with official India Post/RBI rates). Press `D` three times to show the seamless **AWS Bedrock <-> Verified Local Engine** failover safety net.
