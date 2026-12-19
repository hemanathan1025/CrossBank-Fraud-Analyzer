import {z} from 'zod';
export const phoneSchema=z.string().regex(/^\d{10}$/,'Enter a valid 10-digit phone number');
export const profileSchema=z.object({name:z.string().trim().min(2,'Enter your full name'),email:z.string().trim().email('Enter a valid email'),organization:z.string().trim().min(2,'Enter your organization'),role:z.enum(['analyst','admin'])});
export const requiredTransactionColumns=['txn_id','timestamp','source_account','target_account','amount','source_bank','target_bank'] as const;
export function missingTransactionColumns(columns:string[]){const present=new Set(columns.map(x=>x.trim()));return requiredTransactionColumns.filter(column=>!present.has(column));}
