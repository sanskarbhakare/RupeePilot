#!/usr/bin/env node
/**
 * Idempotent DynamoDB Seed Script for FinCopilot single-table design.
 * Loads the 3 personas (Student, Newly Married, Family) directly from src/data/personas.js.
 *
 * Item shapes:
 *   PERSONA#<id> | PROFILE               -> name, income, ratios, riskDefault, ...
 *   PERSONA#<id> | GOAL#<id>             -> name, amount, dueMonth, priority
 *   PERSONA#<id> | EXPENSE#<date>#<id>   -> category, amount, note, date
 *
 * Usage:
 *   NODE_PATH=backend/node_modules AWS_REGION=ap-southeast-2 TABLE_NAME=FinCopilot node scripts/seed.mjs
 */

import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, PutCommand } from '@aws-sdk/lib-dynamodb';
import { PERSONAS } from '../src/data/personas.js';
import {
  RESEARCH_SNAPSHOT_DATE,
  STUDENT_INVESTMENT_OPTIONS,
  MARRIED_COUPLE_INVESTMENT_OPTIONS,
  FAMILY_CHILD_FOCUSED_PRODUCTS,
  FAMILY_INVESTMENT_OPTIONS,
} from '../src/data/investmentDatabase.js';

const region = process.env.AWS_REGION || 'ap-southeast-2';
const tableName = process.env.TABLE_NAME || 'FinCopilot';

const client = new DynamoDBClient({ region });
const ddb = DynamoDBDocumentClient.from(client, {
  marshallOptions: { removeUndefinedValues: true },
});

async function seed() {
  let writeCount = 0;

  for (const persona of PERSONAS) {
    const pk = `PERSONA#${persona.id}`;

    // 1. PROFILE item (idempotent overwrite on PK + SK)
    await ddb.send(
      new PutCommand({
        TableName: tableName,
        Item: {
          PK: pk,
          SK: 'PROFILE',
          id: persona.id,
          name: persona.name,
          profileName: persona.profileName,
          city: persona.city,
          subtitle: persona.subtitle,
          income: persona.income,
          ratios: persona.ratios,
          riskDefault: persona.riskProfile,
          spentSoFar: persona.spentSoFar,
          daysLeftInMonth: persona.daysLeftInMonth,
          emergencyFundSaved: persona.emergencyFundSaved,
          fixedExpenses: persona.fixedExpenses || [],
          children: persona.children || [],
        },
      })
    );
    writeCount += 1;

    // 2. GOAL items
    for (const goal of persona.goals) {
      await ddb.send(
        new PutCommand({
          TableName: tableName,
          Item: {
            PK: pk,
            SK: `GOAL#${goal.id}`,
            id: goal.id,
            name: goal.name,
            amount: goal.amount,
            dueMonth: goal.dueMonth,
            priority: goal.priority || 'high',
          },
        })
      );
      writeCount += 1;
    }

    // 3. EXPENSE items
    for (const exp of persona.recentExpenses || []) {
      await ddb.send(
        new PutCommand({
          TableName: tableName,
          Item: {
            PK: pk,
            SK: `EXPENSE#${exp.date}#${exp.id}`,
            id: exp.id,
            date: exp.date,
            category: exp.category,
            amount: exp.amount,
            note: exp.note,
          },
        })
      );
      writeCount += 1;
    }
  }

  // 4. Profile-Specific Investment Research Databases (Student 74, Married 69, Family 76 + 10 Govt & Category Child Schemes)
  const dbGroups = [
    { profileId: 'student', skPrefix: 'OPTION', items: STUDENT_INVESTMENT_OPTIONS },
    { profileId: 'newly_married', skPrefix: 'OPTION', items: MARRIED_COUPLE_INVESTMENT_OPTIONS },
    { profileId: 'family', skPrefix: 'OPTION', items: FAMILY_INVESTMENT_OPTIONS },
    { profileId: 'family', skPrefix: 'CHILD_PRODUCT', items: FAMILY_CHILD_FOCUSED_PRODUCTS },
  ];

  for (const group of dbGroups) {
    const pk = `INVESTDB#${group.profileId}`;
    for (const item of group.items) {
      await ddb.send(
        new PutCommand({
          TableName: tableName,
          Item: {
            PK: pk,
            SK: `${group.skPrefix}#${item.id}`,
            profileId: group.profileId,
            snapshotDate: RESEARCH_SNAPSHOT_DATE,
            ...item,
          },
        })
      );
      writeCount += 1;
    }
  }

  console.log(
    `Seeded ${PERSONAS.length} personas + 3 investment databases (${writeCount} total items) into ${tableName} (${region}).`
  );
}

seed().catch((err) => {
  console.error('Seed failed:', err.message);
  process.exit(1);
});
