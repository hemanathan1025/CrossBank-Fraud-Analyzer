import type { Firestore, QueryDocumentSnapshot } from 'firebase-admin/firestore';
import { config } from '../config.js';
import type { AnalyzeJob, UserProfile } from '../types/index.js';
import type { JobRecord } from './jobStore.js';

let firestoreInstance: Firestore | null = null;

/**
 * Returns true only when Firebase Firestore credentials are configured in .env.
 * When false, the backend automatically falls back to local disk storage.
 */
export function isFirestoreEnabled(): boolean {
  const { projectId, clientEmail, privateKey } = config.firebase;
  return Boolean(projectId && clientEmail && privateKey);
}

async function getDb(): Promise<Firestore | null> {
  if (!isFirestoreEnabled()) return null;
  if (firestoreInstance) return firestoreInstance;

  const { cert, getApps, initializeApp } = await import('firebase-admin/app');
  const { getFirestore } = await import('firebase-admin/firestore');

  const app =
    getApps()[0] ??
    initializeApp({
      credential: cert({
        projectId: config.firebase.projectId,
        clientEmail: config.firebase.clientEmail,
        privateKey: config.firebase.privateKey,
      }),
    });

  firestoreInstance = getFirestore(app);
  return firestoreInstance;
}

export async function verifyFirebaseIdToken(
  idToken: string
): Promise<{ uid: string; phone?: string; email?: string } | null> {
  if (!isFirestoreEnabled()) return null;
  await getDb();
  const { getAuth } = await import('firebase-admin/auth');
  const decoded = await getAuth().verifyIdToken(idToken);
  return {
    uid: decoded.uid,
    phone: decoded.phone_number,
    email: decoded.email,
  };
}

export async function saveJobToFirestore(record: JobRecord): Promise<void> {
  const db = await getDb();
  if (!db) return;

  await db
    .collection(config.firebase.collectionName)
    .doc(record.job_id)
    .set(JSON.parse(JSON.stringify(record)) as Record<string, unknown>);
}

export async function getJobFromFirestore(jobId: string): Promise<JobRecord | null> {
  const db = await getDb();
  if (!db) return null;

  const snap = await db.collection(config.firebase.collectionName).doc(jobId).get();
  if (!snap.exists) return null;
  return snap.data() as JobRecord;
}

export async function listJobsFromFirestore(): Promise<
  Array<
    AnalyzeJob & {
      created_at: string;
      file_name?: string;
      account_count?: number;
      cluster_count?: number;
      high_risk_count?: number;
      source?: 'firestore' | 'local' | 'demo';
    }
  >
> {
  const db = await getDb();
  if (!db) return [];

  const snapshot = await db
    .collection(config.firebase.collectionName)
    .orderBy('created_at', 'desc')
    .limit(50)
    .get();

  return snapshot.docs.map((doc: QueryDocumentSnapshot) => {
    const d = doc.data() as JobRecord;
    return {
      job_id: d.job_id,
      status: d.status,
      step: d.step,
      ...(d.error ? { error: d.error } : {}),
      created_at: d.created_at,
      file_name: d.file_name,
      account_count: d.account_count,
      cluster_count: d.cluster_count,
      high_risk_count: d.high_risk_count,
      source: 'firestore' as const,
    };
  });
}

export async function getOrInsertUserInFirestore(
  phone: string,
  defaults: Omit<UserProfile, 'phone'>
): Promise<UserProfile | null> {
  const db = await getDb();
  if (!db) return null;

  const ref = db.collection('users').doc(phone);
  const snap = await ref.get();
  if (snap.exists) {
    return snap.data() as UserProfile;
  }

  const now = new Date().toISOString();
  const created: UserProfile = {
    phone,
    ...defaults,
    created_at: now,
    updated_at: now,
  };
  await ref.set(created);
  return created;
}

export async function upsertUserInFirestore(profile: UserProfile): Promise<UserProfile | null> {
  const db = await getDb();
  if (!db) return null;

  const now = new Date().toISOString();
  const ref = db.collection('users').doc(profile.phone);
  const snap = await ref.get();
  const payload: UserProfile = {
    ...profile,
    created_at: snap.exists ? (snap.data() as UserProfile).created_at ?? now : now,
    updated_at: now,
  };
  await ref.set(payload, { merge: true });
  return payload;
}
