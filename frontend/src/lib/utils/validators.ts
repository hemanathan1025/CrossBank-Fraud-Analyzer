import { z } from 'zod';

export const phoneSchema = z
  .string()
  .regex(/^\d{10}$/, 'Enter a valid 10-digit phone number');

export const profileSchema = z.object({
  name: z.string().trim().min(2, 'Enter your full name'),
  email: z.string().trim().email('Enter a valid email'),
  organization: z.string().trim().min(2, 'Enter your organization'),
  role: z.enum(['analyst', 'admin']),
});

export const requiredTransactionColumns = [
  'txn_id',
  'timestamp',
  'source_account',
  'target_account',
  'amount',
  'source_bank',
  'target_bank',
] as const;

const COLUMN_ALIASES: Record<(typeof requiredTransactionColumns)[number], string[]> = {
  txn_id: ['txn_id', 'transaction_id'],
  timestamp: ['timestamp'],
  source_account: ['source_account', 'from_account'],
  target_account: ['target_account', 'to_account'],
  amount: ['amount', 'amount_inr'],
  source_bank: ['source_bank', 'from_bank'],
  target_bank: ['target_bank', 'to_bank'],
};

export function missingTransactionColumns(columns: string[]) {
  const present = new Set(columns.map((x) => x.trim().toLowerCase()));
  return requiredTransactionColumns.filter(
    (column) => !COLUMN_ALIASES[column].some((alias) => present.has(alias))
  );
}
