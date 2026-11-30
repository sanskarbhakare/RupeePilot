import crypto from 'node:crypto';
import { BedrockRuntimeClient, ConverseCommand } from '@aws-sdk/client-bedrock-runtime';
import {
  jsonResponse,
  parseJsonBody,
  validateCopilotPayload,
  reconcileContextWithEngine,
} from '../lib/validation.js';
import { buildPrompt } from '../../../src/copilot/prompt.js';
import { verifyAnswer } from '../../../src/copilot/verify.js';
import { renderTemplateAnswer } from '../../../src/copilot/templates.js';
import { INTENT_TYPES } from '../../../src/copilot/intent.js';

const BEDROCK_TIMEOUT_MS = 6000;
const MAX_CACHE_ENTRIES = 200;

// In-memory warm-Lambda cache keyed by SHA-256(question + verified server factSheet)
const responseCache = new Map();

let bedrockClient = null;
function getBedrockClient() {
  if (!bedrockClient) {
    bedrockClient = new BedrockRuntimeClient({
      region: process.env.BEDROCK_REGION || process.env.AWS_REGION || 'ap-southeast-2',
    });
  }
  return bedrockClient;
}

function cacheKey(question, factSheet) {
  return crypto
    .createHash('sha256')
    .update(question.toLowerCase().trim())
    .update('|')
    .update(JSON.stringify(factSheet))
    .digest('hex');
}

function storeInCache(key, value) {
  if (responseCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = responseCache.keys().next().value;
    if (oldestKey) responseCache.delete(oldestKey);
  }
  responseCache.set(key, value);
}

/**
 * POST /copilot
 * Grounded AI Explainer Lambda using Amazon Bedrock Converse API.
 *
 * Guarantees:
 * - Imports and runs the SAME src/engine/finance.js + src/copilot/* on the server.
 * - Compares server numbers vs client budgetContext; always trusts server numbers.
 * - Hard 6-second timeout on Bedrock; verifies all output numbers with verifyAnswer().
 * - NEVER returns HTTP 500 to the demo: returns HTTP 200 { fallback: true, reason } on any error.
 */
export async function handler(event) {
  const startedAt = Date.now();
  const modelId = process.env.BEDROCK_MODEL_ID;

  // Parse and validate input
  const parsed = parseJsonBody(event?.body);
  if (!parsed.ok) {
    return jsonResponse(400, { error: parsed.error, code: parsed.code });
  }

  const validated = validateCopilotPayload(parsed.data);
  if (!validated.ok) {
    return jsonResponse(400, { error: validated.error, code: validated.code });
  }

  const { question, budgetContext } = validated;

  // Re-run deterministic engine on server & reconcile against client budgetContext
  const {
    serverPersona,
    serverIntent,
    serverFactSheet,
    mismatchDetected,
    mismatches,
  } = reconcileContextWithEngine(question, budgetContext);

  // Never invoke Bedrock for clarification or out-of-scope / prompt-injection refusals
  if (serverIntent.needsClarification || serverIntent.type === INTENT_TYPES.OUT_OF_SCOPE) {
    return jsonResponse(200, {
      answer: renderTemplateAnswer(serverFactSheet),
      source: 'template',
      factSheet: serverFactSheet,
      fallback: false,
    });
  }

  // Check in-memory cache so repeated demo questions return instantly at $0 cost
  const key = cacheKey(question, serverFactSheet);
  if (responseCache.has(key)) {
    const cached = responseCache.get(key);
    console.log(
      JSON.stringify({
        event: 'copilot_invocation',
        cacheHit: true,
        scenario: serverFactSheet.scenario,
        mismatchDetected,
        latencyMs: Date.now() - startedAt,
      })
    );
    return jsonResponse(200, { ...cached, cached: true });
  }

  if (!modelId) {
    return jsonResponse(200, {
      fallback: true,
      reason: 'missing_bedrock_model_id',
      factSheet: serverFactSheet,
    });
  }

  const { system, user } = buildPrompt(question, serverFactSheet, serverPersona);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), BEDROCK_TIMEOUT_MS);

  try {
    const client = getBedrockClient();
    const command = new ConverseCommand({
      modelId,
      system: [{ text: system }],
      messages: [
        {
          role: 'user',
          content: [{ text: user }],
        },
      ],
      inferenceConfig: {
        maxTokens: 400,
        temperature: 0.3,
      },
    });

    const response = await client.send(command, { abortSignal: controller.signal });
    const rawText = response?.output?.message?.content?.[0]?.text?.trim() || '';
    const usage = response?.usage || {};

    // Grounded numeric verification before returning LLM text
    const verification = verifyAnswer(rawText, serverFactSheet);
    const latencyMs = Date.now() - startedAt;

    console.log(
      JSON.stringify({
        event: 'copilot_invocation',
        cacheHit: false,
        modelId,
        scenario: serverFactSheet.scenario,
        mismatchDetected,
        mismatchesCount: mismatches.length,
        inputTokens: usage.inputTokens ?? null,
        outputTokens: usage.outputTokens ?? null,
        totalTokens: usage.totalTokens ?? null,
        verified: verification.ok,
        latencyMs,
      })
    );

    if (!verification.ok) {
      const safePayload = {
        answer: renderTemplateAnswer(serverFactSheet),
        source: 'template',
        factSheet: serverFactSheet,
        fallback: false,
        verificationFallback: true,
      };
      storeInCache(key, safePayload);
      return jsonResponse(200, safePayload);
    }

    const payload = {
      answer: rawText,
      source: 'llm',
      factSheet: serverFactSheet,
      fallback: false,
    };
    storeInCache(key, payload);
    return jsonResponse(200, payload);
  } catch (err) {
    const reason =
      err?.name === 'AbortError'
        ? 'bedrock_timeout_6s'
        : err?.name || 'bedrock_error';

    console.warn(
      JSON.stringify({
        event: 'copilot_fallback',
        reason,
        scenario: serverFactSheet.scenario,
        latencyMs: Date.now() - startedAt,
      })
    );

    // NEVER return 500 to the demo — frontend silently switches to DEMO_MODE
    return jsonResponse(200, {
      fallback: true,
      reason,
      factSheet: serverFactSheet,
    });
  } finally {
    clearTimeout(timer);
  }
}
