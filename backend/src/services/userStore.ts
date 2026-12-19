import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  getOrInsertUserInFirestore,
  isFirestoreEnabled,
  upsertUserInFirestore,
} from './firestoreService.js';
import type { UserProfile } from '../types/index.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const usersDir = path.resolve(__dirname, '..', '..', 'data', 'users');

const DEFAULT_USER_TEMPLATE: Omit<UserProfile, 'phone'> = {
  name: 'Alex Morgan',
  email: 'alex.morgan@northstar.example',
  organization: 'Northstar Bank',
  role: 'analyst',
};

const usersCache = new Map<string, UserProfile>();

function sanitizePhone(phone: string): string {
  const cleaned = phone.trim();
  if (!/^[a-zA-Z0-9_-]{3,20}$/.test(cleaned)) {
    throw new Error('Invalid phone identifier');
  }
  return cleaned;
}

/**
 * Fetches a user profile; on first fetch, inserts the default user record
 * into Firestore (or local cache/disk when Firestore is not configured).
 */
export async function getOrInsertUser(phone: string): Promise<UserProfile> {
  const id = sanitizePhone(phone);

  if (isFirestoreEnabled()) {
    try {
      const remote = await getOrInsertUserInFirestore(id, DEFAULT_USER_TEMPLATE);
      if (remote) {
        usersCache.set(id, remote);
        return remote;
      }
    } catch (err) {
      console.warn('[userStore] Firestore user fetch failed, using local fallback:', err);
    }
  }

  const cached = usersCache.get(id);
  if (cached) return cached;

  try {
    const raw = await fs.readFile(path.join(usersDir, `${id}.json`), 'utf8');
    const parsed = JSON.parse(raw) as UserProfile;
    usersCache.set(id, parsed);
    return parsed;
  } catch {
    const now = new Date().toISOString();
    const created: UserProfile = {
      phone: id,
      ...DEFAULT_USER_TEMPLATE,
      created_at: now,
      updated_at: now,
    };
    usersCache.set(id, created);
    return created;
  }
}

export async function saveUser(profile: UserProfile): Promise<UserProfile> {
  const id = sanitizePhone(profile.phone);
  const normalized: UserProfile = {
    ...profile,
    phone: id,
    updated_at: new Date().toISOString(),
  };

  if (isFirestoreEnabled()) {
    try {
      const saved = await upsertUserInFirestore(normalized);
      if (saved) {
        usersCache.set(id, saved);
        return saved;
      }
    } catch (err) {
      console.warn('[userStore] Firestore user save failed, using local fallback:', err);
    }
  }

  const existing = usersCache.get(id);
  const finalProfile: UserProfile = {
    ...normalized,
    created_at: existing?.created_at ?? normalized.updated_at,
  };
  usersCache.set(id, finalProfile);
  return finalProfile;
}
