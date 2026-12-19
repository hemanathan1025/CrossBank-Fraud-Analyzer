import { parse } from 'csv-parse/sync';
import type { TransactionRow } from '../types/index.js';

export const REQUIRED_COLUMNS = [
  'txn_id',
  'timestamp',
  'source_account',
  'target_account',
  'amount',
  'source_bank',
  'target_bank',
] as const;

const COLUMN_ALIASES: Record<(typeof REQUIRED_COLUMNS)[number], string[]> = {
  txn_id: ['txn_id', 'transaction_id'],
  timestamp: ['timestamp'],
  source_account: ['source_account', 'from_account'],
  target_account: ['target_account', 'to_account'],
  amount: ['amount', 'amount_inr'],
  source_bank: ['source_bank', 'from_bank'],
  target_bank: ['target_bank', 'to_bank'],
};

const MAX_CSV_ROWS = 50_000;

function pickAlias(
  row: Record<string, unknown>,
  aliases: string[]
): unknown {
  for (const key of aliases) {
    if (key in row && row[key] !== undefined && row[key] !== '') {
      return row[key];
    }
  }
  return undefined;
}

/**
 * Parses a CSV buffer, supports canonical and real-world bank column aliases,
 * and validates required transaction columns and bounds.
 */
export function parseTransactionsCsv(buffer: Buffer): TransactionRow[] {
  const text = buffer.toString('utf8').trim();
  if (!text) {
    throw new Error('Uploaded CSV file is empty');
  }

  const rawRecords = parse(text, {
    columns: true,
    skip_empty_lines: true,
    trim: true,
  }) as Record<string, unknown>[];

  if (!rawRecords.length) {
    throw new Error('CSV contains no transaction rows');
  }

  if (rawRecords.length > MAX_CSV_ROWS) {
    throw new Error(`CSV exceeds maximum allowed ${MAX_CSV_ROWS} rows`);
  }

  const headers = new Set(Object.keys(rawRecords[0]).map((h) => h.trim().toLowerCase()));
  const missing = REQUIRED_COLUMNS.filter(
    (col) => !COLUMN_ALIASES[col].some((alias) => headers.has(alias))
  );
  if (missing.length > 0) {
    throw new Error(`Missing required CSV columns: ${missing.join(', ')}`);
  }

  const normalized: TransactionRow[] = [];
  for (let i = 0; i < rawRecords.length; i += 1) {
    const raw = rawRecords[i];
    const amountVal = pickAlias(raw, COLUMN_ALIASES.amount);
    const amount = Number(amountVal);
    if (!Number.isFinite(amount) || amount < 0) {
      throw new Error(`Invalid transaction amount at row ${i + 1}`);
    }

    normalized.push({
      ...raw,
      txn_id: String(pickAlias(raw, COLUMN_ALIASES.txn_id) ?? `TXN-${i + 1}`),
      timestamp: String(pickAlias(raw, COLUMN_ALIASES.timestamp) ?? ''),
      source_account: String(pickAlias(raw, COLUMN_ALIASES.source_account) ?? ''),
      target_account: String(pickAlias(raw, COLUMN_ALIASES.target_account) ?? ''),
      amount,
      source_bank: String(pickAlias(raw, COLUMN_ALIASES.source_bank) ?? ''),
      target_bank: String(pickAlias(raw, COLUMN_ALIASES.target_bank) ?? ''),
    });
  }

  return normalized;
}
