#!/usr/bin/env bash
set -euo pipefail

# One-command AWS Free-Tier Backend Deploy + DynamoDB Seed + Smoke Test
# Usage:
#   AWS_PROFILE=<your-profile> bash scripts/deploy-aws.sh
# Optional overrides:
#   STACK_NAME=rupeepilot-prod AWS_REGION=ap-southeast-2 bash scripts/deploy-aws.sh

STACK_NAME="${STACK_NAME:-rupeepilot-prod}"
AWS_REGION="${AWS_REGION:-ap-southeast-2}"

echo "==> 1/5 Running unit tests & production frontend build check..."
npm run test
npm run build

echo "==> 2/5 Installing backend AWS SDK dependencies for local seeding..."
(cd backend && npm install --no-audit --no-fund)

echo "==> 3/5 Building & deploying AWS SAM stack (${STACK_NAME} in ${AWS_REGION})..."
sam build
sam deploy --guided --stack-name "${STACK_NAME}" --region "${AWS_REGION}"

echo "==> 4/5 Fetching deployed HTTP API Gateway URL..."
API_URL=$(aws cloudformation describe-stacks \
  --stack-name "${STACK_NAME}" \
  --region "${AWS_REGION}" \
  --query "Stacks[0].Outputs[?OutputKey=='ApiBaseUrl'].OutputValue" \
  --output text)

if [ -z "${API_URL}" ] || [ "${API_URL}" = "None" ]; then
  echo "ERROR: Could not read ApiBaseUrl output from stack ${STACK_NAME}."
  exit 1
fi

echo "    Deployed API_URL: ${API_URL}"

echo "==> 5/5 Seeding DynamoDB table FinCopilot in ${AWS_REGION}..."
NODE_PATH=backend/node_modules AWS_REGION="${AWS_REGION}" TABLE_NAME=FinCopilot node scripts/seed.mjs

echo ""
echo "==> Smoke-testing GET /personas..."
curl -fsS "${API_URL}/personas" | head -c 300
echo ""
echo ""
echo "================================================================"
echo "SUCCESS! Connect your frontend to this AWS Free Tier backend by:"
echo "  1) Local preview:  echo 'VITE_API_URL=${API_URL}' > .env.local && npm run dev"
echo "  2) AWS Amplify:    Set Environment Variable VITE_API_URL = ${API_URL}"
echo "================================================================"
