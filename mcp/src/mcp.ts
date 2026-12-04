/** The MCP surface: read-only tools over the decrypted backup. */
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';

import type { Source } from './source.js';
import { accounts, cashFlow, findEntries, goals, overview, spending } from './tools.js';

const INSTRUCTIONS = [
  "Bacchat is the owner's private money notebook (India, rupees). These tools read their latest phone backup; nothing can be changed.",
  'Amounts are in rupees. Write them with the rupee sign and Indian grouping (\u20B912,34,567). Dates are India time, YYYY-MM-DD.',
  'Entries carry the owner\'s own notes ("note"): use them to explain what a spend was for.',
  'A "moved" entry is money between their own accounts (card bill payments, transfers, investing): never count it as spending or income.',
  'Shared spends are recorded at the full amount; nothing is owed back until the money actually arrives.',
  'Start with overview for balances and context; use find_entries for specific spends and spending for totals by category, payee or time.',
].join('\n');

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).describe('YYYY-MM-DD (India time)');
const json = (v: unknown) => ({ content: [{ type: 'text' as const, text: JSON.stringify(v) }] });
const readOnly = { readOnlyHint: true, destructiveHint: false, openWorldHint: false } as const;

export function buildMcp(source: Source, now: () => number = Date.now): McpServer {
  const mcp = new McpServer({ name: 'bacchat', version: '0.1.0' }, { instructions: INSTRUCTIONS });
  const snap = () => source.snapshot();

  mcp.registerTool(
    'overview',
    { title: 'Money overview', description: 'Net worth, what is owned and owed per account, goal money, spend this and last month, and when the phone last backed up.', annotations: readOnly },
    async () => json(overview(await snap(), now())),
  );

  mcp.registerTool(
    'accounts',
    { title: 'Accounts', description: 'Every account with its balance (or dues and limit for cards), goal money held in it, and fund holdings with units and NAV.', annotations: readOnly },
    async () => json(accounts(await snap())),
  );

  mcp.registerTool(
    'find_entries',
    {
      title: 'Find entries',
      description:
        'Individual entries with date, time, amount, payee, category, account, source and the owner\'s note. Filter by dates (default last 90 days), text (payee, note or category), category, account, kind, amount range. Use it to explain spends or list what made up a total.',
      inputSchema: {
        from: day.optional(),
        to: day.optional(),
        text: z.string().max(100).optional().describe('Words in the payee, note or category, e.g. "gym" or "Suyesha"'),
        category: z.string().max(60).optional().describe('Category name or part of it'),
        account: z.string().max(60).optional().describe('Account name or part of it, e.g. "Slice Credit"'),
        kind: z.enum(['spent', 'received', 'moved', 'any']).optional(),
        minAmount: z.number().nonnegative().optional().describe('Rupees'),
        maxAmount: z.number().nonnegative().optional().describe('Rupees'),
        sort: z.enum(['newest', 'oldest', 'largest']).optional(),
        limit: z.number().int().min(1).max(300).optional().describe('Default 50'),
      },
      annotations: readOnly,
    },
    async (args) => json(findEntries(await snap(), args, now())),
  );

  mcp.registerTool(
    'spending',
    {
      title: 'Spending totals',
      description: 'Total spending in a date range (default last 30 days) grouped by category, payee, account, day or month, with each group\'s share and biggest spend. Moves between own accounts are left out.',
      inputSchema: {
        from: day.optional(),
        to: day.optional(),
        groupBy: z.enum(['category', 'payee', 'account', 'day', 'month']).optional(),
        top: z.number().int().min(1).max(200).optional().describe('Most groups to return, default 25'),
      },
      annotations: readOnly,
    },
    async (args) => json(spending(await snap(), args, now())),
  );

  mcp.registerTool(
    'cash_flow',
    {
      title: 'Cash flow',
      description: 'Money in and out per month (moves between own accounts excluded).',
      inputSchema: { months: z.number().int().min(1).max(24).optional().describe('Default 6') },
      annotations: readOnly,
    },
    async ({ months }) => json(cashFlow(await snap(), months ?? 6, now())),
  );

  mcp.registerTool(
    'goals',
    { title: 'Goals', description: 'Savings goals: saved, target, remaining, percent and which account holds the money.', annotations: readOnly },
    async () => json(goals(await snap())),
  );

  return mcp;
}
