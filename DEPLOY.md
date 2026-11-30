# RupeePilot — AWS Free-Tier Serverless Deployment Guide

Deploy the entire backend with **one AWS SAM command** in `ap-southeast-2` (Sydney) with DynamoDB On-Demand, HTTP API throttling, ARM64 Node.js 20 Lambdas, Amazon Bedrock Converse, and a ₹500 monthly AWS Budgets alert.

---

## Step-by-Step Build & Verification Order

### 1. Install Dependencies & Verify All Unit Tests
```bash
npm install
npm run test
npm run lint
npm run build
(cd backend && npm install)
```

### 2. Enable Amazon Bedrock Model Access
1. Open the AWS Console in **`ap-southeast-2`** (Sydney).
2. Navigate to **Amazon Bedrock -> Model access** and confirm access for `anthropic.claude-3-haiku-20240307-v1:0` or `apac.amazon.nova-micro-v1:0` (both work via the Bedrock **Converse API**).

### Quick 1-Command Deploy & Seed (`ap-southeast-2`)
After running `aws login --region ap-southeast-2 --profile <your-profile>` on your computer, you can deploy, seed DynamoDB, and smoke-test everything in one step:
```bash
AWS_PROFILE=<your-profile> bash scripts/deploy-aws.sh
```
Or follow the step-by-step commands below:

### 3. Deploy DynamoDB Table, HTTP API, 6 Lambdas & ₹500 Budget Alert
```bash
sam build
sam deploy --guided
```
Recommended guided prompts:
- **Stack Name**: `rupeepilot-prod`
- **AWS Region**: `ap-southeast-2`
- **Parameter AwsRegion**: `ap-southeast-2`
- **Parameter BedrockModelId**: `anthropic.claude-3-haiku-20240307-v1:0` (or `apac.amazon.nova-micro-v1:0`)
- **Parameter AmplifyOrigin**: `https://main.<your-app-id>.amplifyapp.com`
- **Parameter BudgetAlertEmail**: `<your-email>`

> **Free Tier Note:** `template.yaml` externalizes `@aws-sdk/*` (pre-installed in the Node.js 20 Lambda runtime) for ultra-fast builds and omits `ReservedConcurrentExecutions` so deployment never fails on brand-new AWS accounts with a 10-concurrency unreserved floor. Traffic is safely capped at API Gateway (`10 req/s`, burst `20`). Every editable panel in the frontend syncs atomically to DynamoDB via `PUT /personas/{id}`.

Record the `ApiBaseUrl` output from CloudFormation:
```bash
export API_URL="https://<api-id>.execute-api.ap-southeast-2.amazonaws.com/prod"
```

### 4. Seed DynamoDB (Idempotent — Safe to Run Twice)
```bash
NODE_PATH=backend/node_modules AWS_REGION=ap-southeast-2 TABLE_NAME=FinCopilot node scripts/seed.mjs
```
Verify: run the command a second time; it overwrites the exact same deterministic `PK`/`SK` keys with zero duplicate rows.

### 5. Verify Every Endpoint with `curl`

**1. List Personas (`GET /personas`)**
```bash
curl -s "$API_URL/personas" | jq .
```

**2. Get Persona Profile + Goals + Expenses (`GET /personas/{id}`)**
```bash
curl -s "$API_URL/personas/student" | jq .
```

**3. Update Monthly Income (`PUT /personas/{id}/income`)**
```bash
curl -s -X PUT "$API_URL/personas/student/income" \
  -H "Content-Type: application/json" \
  -d '{"income": 20000}' | jq .
```

**4. Add Expense (`POST /personas/{id}/expenses`)**
```bash
curl -s -X POST "$API_URL/personas/student/expenses" \
  -H "Content-Type: application/json" \
  -d '{"category": "wants", "amount": 450, "note": "Weekend movie ticket"}' | jq .
```

**5. Ask Grounded Co-Pilot (`POST /copilot`)**
```bash
curl -s -X POST "$API_URL/copilot" \
  -H "Content-Type: application/json" \
  -d '{
    "question": "Can I afford a ₹35,000 phone on no-cost EMI?",
    "budgetContext": {
      "persona": { "id": "student", "name": "Student", "income": 15000 }
    }
  }' | jq .
```
Verify: If Bedrock is temporarily unreachable or denied, the Lambda returns HTTP `200` with `{"fallback": true, "reason": "..."}` — never a `500`, and the frontend automatically serves the verified deterministic engine answer.

### 6. Deploy Frontend on AWS Amplify
1. Push this repository to a public GitHub repo and connect it in **AWS Amplify Console** — Amplify automatically reads `amplify.yml` (`npm install`, `npm run test`, `npm run build` -> `dist/`).
2. In **Amplify Console -> Hosting -> Environment variables**, add:
   - `VITE_API_URL` = `https://<api-id>.execute-api.ap-southeast-2.amazonaws.com/prod`
3. Trigger build, copy your live `https://main.<app-id>.amplifyapp.com` URL, and re-run `sam deploy` with `AmplifyOrigin` set to that exact URL for strict CORS allowlisting.

---

## Pre-Demo Checklist
- [ ] Run `npm run test && npm run lint && npm run build` (all green).
- [ ] Re-run `NODE_PATH=backend/node_modules AWS_REGION=ap-southeast-2 TABLE_NAME=FinCopilot node scripts/seed.mjs` 10 minutes before judging to reset personas cleanly.
- [ ] Warm the Co-Pilot cache once by clicking the `₹35,000 phone on no-cost EMI` starter chip on **Student**, **Newly Married**, and **Family** (via the Login Page / **Change Profile**).
- [ ] Confirm the 3 distinct verdicts: **Student = Not Advisable**, **Newly Married = Comfortable**, **Family = Tight**.
- [ ] Test pressing `D` three times (or opening `?demo=1`) to confirm instant offline deterministic failover.

## Rollback Plan
1. **Instant Frontend Demo Safety**: Append `?demo=1` to the Amplify URL (or press `D` three times) — immediately bypasses all network calls and serves verified local engine math.
2. **Backend Stack Rollback**: Re-deploy the previous Git commit via `sam build && sam deploy` or tear down the stack cleanly with `sam delete --stack-name rupeepilot-prod`.

---

## AWS Build Summary (Ready to Paste for Round 1 Submission)

- **AWS Amplify Hosting**: Automates CI/CD (`amplify.yml`: install, Vitest suite, Vite production build) and serves the React SPA over CloudFront CDN with zero server management.
- **Amazon API Gateway (HTTP API)**: Routes 5 REST endpoints with strict Amplify origin CORS allowlisting and built-in rate throttling (10 req/s, burst 20) inside the AWS Free Tier.
- **AWS Lambda (Node.js 20, ARM64, ESM)**: Executes stateless, least-privilege handlers bundled via `esbuild` — sharing the exact same deterministic `src/engine/finance.js` module as the browser so client and server math never diverge.
- **Amazon DynamoDB (On-Demand Single Table `FinCopilot`)**: Stores persona profiles, yearly goals, logged expenses, and regulator-cited investment databases under a single `PK`/`SK` schema with `PAY_PER_REQUEST` billing and ₹0 idle cost.
- **Amazon Bedrock (Converse API)**: Converts verified, server-recomputed JSON fact sheets into concise (<150-word), Indian-formatted explanations with a 6-second timeout, in-memory SHA-256 response cache, numeric hallucination verification (`src/copilot/verify.js`), and automatic HTTP 200 offline fallback.
- **Amazon CloudWatch & AWS Budgets**: Emits structured zero-PII latency/token logs and enforces a ₹500 (~$6 USD) monthly spend alert.
