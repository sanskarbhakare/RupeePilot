# Grounded AI Architecture — How RupeePilot Guarantees Zero-Hallucination Math

## Core Principle

**The LLM never does math and never decides financial verdicts.**

Large language models are great at clear, empathetic explanation, but unreliable at multi-step Indian rupee arithmetic, reducing-balance EMI formulas, and GST-on-implicit-interest calculations. RupeePilot separates **computation** from **communication**:

1. **Deterministic Code (`src/engine/finance.js` + `src/copilot/`)** parses the question, runs the exact financial formulas, applies documented verdict thresholds, and produces a verified `FACT_SHEET` JSON object.
2. **Amazon Bedrock (Converse API)** receives only that `FACT_SHEET` inside delimited `<FACT_SHEET>` tags and translates it into a friendly, <150-word explanation.
3. **Output Verification (`src/copilot/verify.js`)** scans every rupee figure and percentage in the LLM's output against the `FACT_SHEET`. If even one number is invented or altered, the LLM response is discarded and replaced by a deterministic template rendered directly from the `FACT_SHEET`.

---

## Architecture Flow Diagram

```text
  User Question ("Can I afford a ₹35,000 phone on no-cost EMI?")
         │
         ▼
  ┌──────────────────────────────────────────────────────────┐
  │ 1. Rule-Based Intent & Parser (src/copilot/intent.js)    │
  │    • Prompt-injection & out-of-scope guardrails          │
  │    • Indian/Hinglish amount parser (₹35k, 1.5L, hazaar)  │
  │    • Duration parser (6 months, by Dec, next semester)   │
  └──────────────────────────┬───────────────────────────────┘
                             │
              ┌──────────────┴──────────────┐
              ▼                             ▼
      Out-of-Scope /                Valid Financial Intent
      Needs Clarification                   │
      (Immediate Safe Reply)                ▼
                                   ┌────────────────────────────────────────┐
                                   │ 2. Deterministic Engine & Scenarios    │
                                   │    (src/engine/finance.js +            │
                                   │     src/copilot/scenarios.js)          │
                                   │    • Runs identically in Browser AND   │
                                   │      AWS Lambda (server reconciles!)   │
                                   │    • Computes EMI, hidden no-cost EMI  │
                                   │      fees + 18% GST, safe-to-spend     │
                                   │      impact, goal delay & verdict      │
                                   └────────────────┬───────────────────────┘
                                                    │
                                                    ▼
                                          Verified FACT_SHEET
                                                    │
                                    ┌───────────────┴───────────────┐
                                    │                               │
                          Live Mode (AWS Lambda)           Demo / Fallback Mode
                                    │                               │
                                    ▼                               │
                      ┌───────────────────────────┐                 │
                      │ 3. Bedrock Converse API   │                 │
                      │    • System prompt rules  │                 │
                      │    • 6s timeout + cache   │                 │
                      └─────────────┬─────────────┘                 │
                                    │                               │
                                    ▼                               │
                      ┌───────────────────────────┐                 │
                      │ 4. Output Verifier        │                 │
                      │    (verifyAnswer)         │                 │
                      │    Checks every ₹ / %     │                 │
                      │    against FACT_SHEET     │                 │
                      └──────┬────────────┬───────┘                 │
                             │            │                         │
                           PASS         FAIL / TIMEOUT              │
                             │            │                         │
                             ▼            └────────────┬────────────┘
                     Verified LLM Text                 ▼
                                         ┌───────────────────────────┐
                                         │ 5. Deterministic Template │
                                         │    (renderTemplateAnswer) │
                                         └─────────────┬─────────────┘
                                                       │
                                                       ▼
                                         Grounded Answer + Disclaimer
                                     ("Educational only, not investment advice.")
```

---

## Key Safety & Trust Properties

- **Exact Allocation Invariant**: Sinking funds (`sum(yearly goals) / 12`) are taken off the top, and the remainder is split by persona ratios (`50/30/20` or `55/25/20`). Residual rounding goes to `invest` so `needs + wants + sinking + invest === income` holds across every income level. If sinking exceeds `35%` of income, the engine flags `"goals unrealistic"` and returns a stretched timeline.
- **Deterministic Verdict Rules**:
  - `comfortable`: monthly commitment `<= 25%` of wants budget AND new daily safe-to-spend `>= 60%` of current AND no goal delayed.
  - `tight`: commitment `<= 60%` of wants budget OR safe-to-spend drops more than 40% OR delays a goal by `<= 2` months (while wants stays `<= 100%`).
  - `not advisable`: pushes wants utilization over `100%`, exceeds `60%` of wants, breaks emergency fund target, or delays a goal past its due month.
- **Hidden No-Cost EMI Transparency**: Explicitly breaks out forfeited cash discount, bank processing fee, 18% GST charged on the bank's implicit interest component, true effective cost, and implied annualized interest rate.
- **Server-Side Reconciliation**: Even though the browser computes `budgetContext` locally for instant UI updates, the AWS Lambda handler re-runs `src/engine/finance.js` server-side and trusts the server's numbers if the client payload disagrees.
- **Prompt Injection Defense**: Questions are capped at 500 characters, stripped of delimiter tags, screened for rule-override phrases before reaching Bedrock, and isolated inside `<QUESTION>` tags.
