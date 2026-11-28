# RupeePilot — AWS Serverless Deployment Guide

Deploy the entire backend with **one SAM command** in `ap-south-1` (Mumbai) with DynamoDB On-Demand, HTTP API throttling, Lambda concurrency caps, and a ₹500 monthly AWS Budgets alert.

---

## Step-by-Step Build & Verification Order

### 1. Install Backend Dependencies & Verify Tests
```bash
npm install
npm run test
(cd backend && npm install)
```

### 2. Enable Amazon Bedrock Model Access
1. Open the AWS Console in **`ap-south-1`** (or `us-east-1` if your account enables Claude Haiku there).
2. Navigate to **Amazon Bedrock -> Model access** and request/verify access for `anthropic.claude-3-haiku-20240307-v1:0` (or pass your preferred Converse-compatible `BedrockModelId` parameter).

### 3. Deploy Table, HTTP API, Lambdas & ₹500 Budget Alert
```bash
sam build
sam deploy --guided
```
Recommended guided prompts:
- **Stack Name**: `rupeepilot-prod`
- **AWS Region**: `ap-south-1`
- **Parameter AwsRegion**: `ap-south-1`
- **Parameter BedrockModelId**: `anthropic.claude-3-haiku-20240307-v1:0`
- **Parameter AmplifyOrigin**: `https://main.<your-app-id>.amplifyapp.com`
- **Parameter BudgetAlertEmail**: `<your-email>`

Record the `ApiBaseUrl` output from CloudFormation:
```bash
export API_URL="https://<api-id>.execute-api.ap-south-1.amazonaws.com/prod"
```

### 4. Seed DynamoDB (Idempotent — Safe to Run Twice)
```bash
AWS_REGION=ap-south-1 TABLE_NAME=FinCopilot node scripts/seed.mjs
```
Verify: run the command a second time; it overwrites the same deterministic `PK`/`SK` keys with zero duplicate rows.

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
Verify: If Bedrock is temporarily unreachable or denied, the Lambda returns HTTP `200` with `{"fallback": true, "reason": "..."}` — never a `500`.

### 6. Deploy Frontend on AWS Amplify
1. Connect this repository in **AWS Amplify Console** — it automatically reads `amplify.yml`.
2. In **Amplify Console -> Hosting -> Environment variables**, set:
   - `VITE_API_URL` = `https://<api-id>.execute-api.ap-south-1.amazonaws.com/prod`
3. Trigger build and update `AmplifyOrigin` in SAM parameters if needed so CORS strictly allows your production domain.

---

## Least-Privilege Bedrock IAM Policy (Scoped to Model ARN)

Included in `template.yaml` on `CopilotFunction`:
```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "BedrockConverseScopedModel",
      "Effect": "Allow",
      "Action": ["bedrock:InvokeModel"],
      "Resource": "arn:aws:bedrock:ap-south-1::foundation-model/anthropic.claude-3-haiku-20240307-v1:0"
    }
  ]
}
```

---

## Pre-Demo Checklist
- [ ] Run `npm run test` (all unit + invariant tests green).
- [ ] Re-run `node scripts/seed.mjs` 10 minutes before judging to reset personas to pristine seed state.
- [ ] Warm the Co-Pilot cache once by clicking the `₹35,000 phone on no-cost EMI` starter chip on Student, Newly Married, and Family.
- [ ] Confirm the 3 distinct verdicts: **Student = Not Advisable**, **Newly Married = Comfortable**, **Family = Tight**.
- [ ] Test toggling `DEMO_MODE` by pressing `D` three times (or opening `?demo=1`) so you have a 1-second offline safety net on stage.

## Rollback Plan
1. **Instant Frontend Demo Safety**: Append `?demo=1` to the Amplify URL (or press `D` three times) — immediately bypasses all network calls and serves verified local engine math.
2. **Backend Stack Rollback**: Re-deploy the previous Git commit via `sam build && sam deploy` or tear down the stack cleanly with `sam delete --stack-name rupeepilot-prod`.

---

## AWS Build Summary (Ready to Paste for Submission)

- **AWS Amplify Hosting**: Builds and serves the React + Vite frontend with automated CI/CD via `amplify.yml` and global CDN delivery.
- **Amazon API Gateway (HTTP API)**: Provides low-cost, low-latency routing for the 5 REST endpoints with strict CORS allowlisting and built-in rate throttling (10 req/s, burst 20) to prevent abuse.
- **AWS Lambda (Node.js 20, ARM64, ESM)**: Runs stateless, least-privilege handlers bundled with esbuild — reusing the exact same pure JavaScript finance engine (`src/engine/finance.js`) as the browser so server and client math never diverge. Reserved concurrency (5) bounds blast radius and cost.
- **Amazon DynamoDB (On-Demand Single Table `FinCopilot`)**: Stores persona profiles, yearly goals, and logged expenses under a single `PK`/`SK` schema (`PERSONA#<id>`) with pay-per-request billing and zero idle cost.
- **Amazon Bedrock (Converse API)**: Translates verified, server-recomputed JSON fact sheets into concise (<150 word), Indian-formatted explanations with a 6-second timeout, in-memory SHA-256 response cache, numeric hallucination verification, and graceful HTTP 200 fallback.
- **Amazon CloudWatch & AWS Budgets**: Logs structured token usage and latency metrics (zero PII) and enforces a ₹500 (~$6 USD) monthly spend alert.
