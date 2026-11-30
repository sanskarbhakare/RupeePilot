import { ScanCommand } from '@aws-sdk/lib-dynamodb';
import { ddb, TABLE_NAME } from '../lib/dynamo.js';
import { jsonResponse, errorResponse } from '../lib/validation.js';

/**
 * GET /personas
 * Returns all persona PROFILE items from DynamoDB single table FinCopilot.
 */
export async function handler() {
  try {
    const result = await ddb.send(
      new ScanCommand({
        TableName: TABLE_NAME,
        FilterExpression: 'SK = :sk',
        ExpressionAttributeValues: {
          ':sk': 'PROFILE',
        },
      })
    );

    const personas = (result.Items || []).map((item) => ({
      id: item.id,
      name: item.name,
      profileName: item.profileName,
      city: item.city,
      subtitle: item.subtitle,
      income: item.income,
      ratios: item.ratios,
      riskDefault: item.riskDefault,
      riskProfile: item.riskDefault,
      spentSoFar: item.spentSoFar,
      daysLeftInMonth: item.daysLeftInMonth,
      emergencyFundSaved: item.emergencyFundSaved,
      children: Array.isArray(item.children) ? item.children : [],
    }));

    return jsonResponse(200, { personas });
  } catch (err) {
    console.error(JSON.stringify({ event: 'get_personas_error', message: err?.name || 'Error' }));
    return errorResponse(500, 'Failed to load personas.', 'DB_READ_ERROR');
  }
}
