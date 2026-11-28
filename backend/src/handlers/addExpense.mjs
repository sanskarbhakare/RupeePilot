import crypto from 'node:crypto';
import { PutCommand, UpdateCommand } from '@aws-sdk/lib-dynamodb';
import { ddb, TABLE_NAME } from '../lib/dynamo.js';
import {
  jsonResponse,
  errorResponse,
  parseJsonBody,
  validatePersonaId,
  validateExpensePayload,
} from '../lib/validation.js';

/**
 * POST /personas/{id}/expenses
 * Validates category and amount, writes EXPENSE#<date>#<id>, and increments spentSoFar atomically.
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

  const expenseCheck = validateExpensePayload(parsed.data);
  if (!expenseCheck.ok) {
    return errorResponse(400, expenseCheck.error, expenseCheck.code);
  }

  const { category, amount, note } = expenseCheck.expense;
  const date = new Date().toISOString().slice(0, 10);
  const expenseId = crypto.randomUUID().slice(0, 8);
  const pk = `PERSONA#${idCheck.id}`;
  const sk = `EXPENSE#${date}#${expenseId}`;

  try {
    // Update PROFILE spentSoFar first with attribute_exists(PK) guard so unknown personas fail cleanly
    await ddb.send(
      new UpdateCommand({
        TableName: TABLE_NAME,
        Key: { PK: pk, SK: 'PROFILE' },
        UpdateExpression: 'SET spentSoFar.#cat = if_not_exists(spentSoFar.#cat, :zero) + :amt',
        ConditionExpression: 'attribute_exists(PK)',
        ExpressionAttributeNames: {
          '#cat': category,
        },
        ExpressionAttributeValues: {
          ':zero': 0,
          ':amt': amount,
        },
      })
    );

    const item = {
      PK: pk,
      SK: sk,
      id: expenseId,
      date,
      category,
      amount,
      note,
      createdAt: new Date().toISOString(),
    };

    await ddb.send(
      new PutCommand({
        TableName: TABLE_NAME,
        Item: item,
      })
    );

    return jsonResponse(201, {
      id: expenseId,
      date,
      category,
      amount,
      note,
    });
  } catch (err) {
    if (err?.name === 'ConditionalCheckFailedException') {
      return errorResponse(404, 'Persona not found.', 'PERSONA_NOT_FOUND');
    }
    console.error(JSON.stringify({ event: 'add_expense_error', message: err?.name || 'Error' }));
    return errorResponse(500, 'Failed to save expense.', 'DB_WRITE_ERROR');
  }
}
