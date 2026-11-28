import { UpdateCommand } from '@aws-sdk/lib-dynamodb';
import { ddb, TABLE_NAME } from '../lib/dynamo.js';
import {
  jsonResponse,
  errorResponse,
  parseJsonBody,
  validatePersonaId,
  validateIncomePayload,
} from '../lib/validation.js';

/**
 * PUT /personas/{id}/income
 * Validates positive income and updates the persona PROFILE item in DynamoDB.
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

  const incomeCheck = validateIncomePayload(parsed.data);
  if (!incomeCheck.ok) {
    return errorResponse(400, incomeCheck.error, incomeCheck.code);
  }

  try {
    const result = await ddb.send(
      new UpdateCommand({
        TableName: TABLE_NAME,
        Key: {
          PK: `PERSONA#${idCheck.id}`,
          SK: 'PROFILE',
        },
        UpdateExpression: 'SET income = :income, updatedAt = :updatedAt',
        ConditionExpression: 'attribute_exists(PK)',
        ExpressionAttributeValues: {
          ':income': incomeCheck.income,
          ':updatedAt': new Date().toISOString(),
        },
        ReturnValues: 'ALL_NEW',
      })
    );

    return jsonResponse(200, {
      id: idCheck.id,
      income: result.Attributes.income,
      updatedAt: result.Attributes.updatedAt,
    });
  } catch (err) {
    if (err?.name === 'ConditionalCheckFailedException') {
      return errorResponse(404, 'Persona not found.', 'PERSONA_NOT_FOUND');
    }
    console.error(JSON.stringify({ event: 'update_income_error', message: err?.name || 'Error' }));
    return errorResponse(500, 'Failed to update income.', 'DB_WRITE_ERROR');
  }
}
