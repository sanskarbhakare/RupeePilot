import { QueryCommand } from '@aws-sdk/lib-dynamodb';
import { ddb, TABLE_NAME } from '../lib/dynamo.js';
import { jsonResponse, errorResponse, validatePersonaId } from '../lib/validation.js';

/**
 * GET /personas/{id}
 * Returns profile + goals + recent expenses for a single persona via PK query.
 */
export async function handler(event) {
  const idCheck = validatePersonaId(event?.pathParameters?.id);
  if (!idCheck.ok) {
    return errorResponse(400, idCheck.error, idCheck.code);
  }

  try {
    const result = await ddb.send(
      new QueryCommand({
        TableName: TABLE_NAME,
        KeyConditionExpression: 'PK = :pk',
        ExpressionAttributeValues: {
          ':pk': `PERSONA#${idCheck.id}`,
        },
      })
    );

    const items = result.Items || [];
    if (items.length === 0) {
      return errorResponse(404, 'Persona not found.', 'PERSONA_NOT_FOUND');
    }

    let profile = null;
    const goalItems = [];
    const expenseItems = [];

    for (const item of items) {
      if (item.SK === 'PROFILE') {
        profile = {
          id: item.id,
          name: item.name,
          profileName: item.profileName,
          city: item.city,
          subtitle: item.subtitle,
          income: item.income,
          ratios: item.ratios,
          riskDefault: item.riskDefault,
          riskProfile: item.riskProfile || item.riskDefault,
          spentSoFar: item.spentSoFar,
          daysLeftInMonth: item.daysLeftInMonth,
          emergencyFundSaved: item.emergencyFundSaved,
          children: Array.isArray(item.children) ? item.children : [],
          ...(Array.isArray(item.fixedExpenses) ? { fixedExpenses: item.fixedExpenses } : {}),
          ...(Array.isArray(item.customInvestments) ? { customInvestments: item.customInvestments } : {}),
          ...(item.syncedAt ? { syncedAt: item.syncedAt } : {}),
        };
        if (item.syncedAt && Array.isArray(item.goals)) {
          profile._syncedGoals = item.goals;
        }
        if (item.syncedAt && Array.isArray(item.recentExpenses)) {
          profile._syncedExpenses = item.recentExpenses;
        }
      } else if (typeof item.SK === 'string' && item.SK.startsWith('GOAL#')) {
        goalItems.push({
          id: item.id,
          name: item.name,
          amount: item.amount,
          dueMonth: item.dueMonth,
          priority: item.priority || 'high',
        });
      } else if (typeof item.SK === 'string' && item.SK.startsWith('EXPENSE#')) {
        expenseItems.push({
          id: item.id,
          date: item.date,
          category: item.category,
          amount: item.amount,
          note: item.note,
        });
      }
    }

    if (!profile) {
      return errorResponse(404, 'Persona profile not found.', 'PROFILE_NOT_FOUND');
    }

    const goals = Array.isArray(profile._syncedGoals) ? profile._syncedGoals : goalItems;
    const expenses = Array.isArray(profile._syncedExpenses)
      ? profile._syncedExpenses
      : expenseItems.sort((a, b) => String(b.date).localeCompare(String(a.date)));

    delete profile._syncedGoals;
    delete profile._syncedExpenses;

    return jsonResponse(200, {
      profile,
      goals,
      expenses,
      customInvestments: Array.isArray(profile.customInvestments) ? profile.customInvestments : [],
    });
  } catch (err) {
    console.error(JSON.stringify({ event: 'get_persona_error', message: err?.name || 'Error' }));
    return errorResponse(500, 'Failed to load persona details.', 'DB_READ_ERROR');
  }
}
