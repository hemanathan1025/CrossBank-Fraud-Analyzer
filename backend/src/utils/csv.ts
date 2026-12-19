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

/**
 * Parses a CSV buffer and validates required transaction columns.
 */
export function parseTransactionsCsv(buffer: Buffer): TransactionRow[] {
  const text = buffer.toString('utf8').trim();
  if (!text) {
    throw new Error('Uploaded CSV file is empty');
  }

  const records = parse(text, {
    columns: true,
    skip_empty_lines: true,
    trim: true,
  }) as TransactionRow[];

  if (!records.length) {
    throw new Error('CSV contains no transaction rows');
  }

  const headers = Object.keys(records[0]);
  const missing = REQUIRED_COLUMNS.filter((col) => !headers.includes(col));
  if (missing.length > 0) {
    throw new Error(`Missing required CSV columns: ${missing.join(', ')}`);
  }

  return records;
}
