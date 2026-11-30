import { GetCommand, PutCommand } from '@aws-sdk/lib-dynamodb';
import { ddb, TABLE_NAME } from '../lib/dynamo.js';
import {
  jsonResponse,
  errorResponse,
  parseJsonBody,
  validatePersonaId,
  validateSyncPersonaPayload,
} from '../lib/validation.js';
import { PERSONAS } from '../../../src/data/personas.js';

/**
 * PUT /personas/{id}
 * Persists the full editable persona state (income, ratios, fixed bills, recent expenses,
 * yearly goals, children, emergency fund, risk profile, custom investments) atomically
 * to the DynamoDB single table `FinCopilot` (1 WCU, Free Tier friendly).
 */
export async function handler(event) {
  const idCheck = validatePersonaId(event?.pathParameters?.id);
  if (!idCheck.ok) {
    return errorResponse(400, idCheck.error, idCheck.code);
  }

  const parsed = parseJsonBody(event?.body);
  if (!parsed.ok) {
    return errorResponse(400, parsed.error, parsed.code);
  }

  const stateCheck = validateSyncPersonaPayload(parsed.data);
  if (!stateCheck.ok) {
    return errorResponse(400, stateCheck.error, stateCheck.code);
  }

  const pk = `PERSONA#${idCheck.id}`;
  const seed = PERSONAS.find((p) => p.id === idCheck.id);

  try {
    const existingRes = await ddb.send(
      new GetCommand({
        TableName: TABLE_NAME,
        Key: { PK: pk, SK: 'PROFILE' },
      })
    );

    const base = existingRes.Item || seed;
    if (!base) {
      return errorResponse(404, 'Persona not found.', 'PERSONA_NOT_FOUND');
    }

    const syncedAt = new Date().toISOString();
    const updatedItem = {
      PK: pk,
      SK: 'PROFILE',
      id: idCheck.id,
      name: base.name || idCheck.id,
      subtitle: base.subtitle || '',
      profileName: stateCheck.state.profileName || base.profileName || base.name,
      city: stateCheck.state.city || base.city || 'India',
      income: stateCheck.state.income,
      ratios: stateCheck.state.ratios || base.ratios,
      riskDefault: stateCheck.state.riskDefault,
      riskProfile: stateCheck.state.riskProfile,
      daysLeftInMonth: stateCheck.state.daysLeftInMonth,
      emergencyFundSaved: stateCheck.state.emergencyFundSaved,
      spentSoFar: stateCheck.state.spentSoFar,
      fixedExpenses: stateCheck.state.fixedExpenses,
      recentExpenses: stateCheck.state.recentExpenses,
      goals: stateCheck.state.goals,
      children: stateCheck.state.children,
      customInvestments: stateCheck.state.customInvestments,
      syncedAt,
      updatedAt: syncedAt,
    };

    await ddb.send(
      new PutCommand({
        TableName: TABLE_NAME,
        Item: updatedItem,
      })
    );

    return jsonResponse(200, {
      ok: true,
      id: idCheck.id,
      syncedAt,
    });
  } catch (err) {
    console.error(JSON.stringify({ event: 'sync_persona_error', message: err?.name || 'Error' }));
    return errorResponse(500, 'Failed to sync persona state.', 'DB_WRITE_ERROR');
  }
}
