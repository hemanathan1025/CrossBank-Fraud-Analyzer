import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const backendRoot = path.resolve(__dirname, '..');

// Load .env if present; if missing or incomplete, local defaults apply automatically.
dotenv.config({ path: path.join(backendRoot, '.env') });

const rawAiServerUrl = (process.env.AI_SERVER_URL || '').trim();
const rawAiMode = (process.env.AI_MODE || '').trim().toLowerCase();
const rawAuthMode = (process.env.AUTH_MODE || '').trim().toLowerCase();

export interface FirebaseConfig {
  projectId: string;
  clientEmail: string;
  privateKey: string;
  collectionName: string;
}

export interface AppConfig {
  port: number;
  host: string;
  corsOrigin: string;
  aiMode: 'offline' | 'realtime';
  authMode: 'demo' | 'live';
  aiServerUrl: string;
  aiApiKey: string;
  mockDataDir: string;
  fallbackMockDir: string;
  firebase: FirebaseConfig;
}

export const config: AppConfig = {
  port: Number(process.env.PORT) || 8000,
  host: process.env.HOST || '0.0.0.0',
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:3000',
  // Use local offline AI values whenever no real-time AI server link is configured
  aiMode: rawAiMode === 'realtime' && rawAiServerUrl ? 'realtime' : 'offline',
  authMode: rawAuthMode === 'live' ? 'live' : 'demo',
  aiServerUrl: rawAiServerUrl,
  aiApiKey: (process.env.AI_API_KEY || '').trim(),
  mockDataDir: path.join(backendRoot, 'data', 'mock'),
  fallbackMockDir: path.resolve(backendRoot, '..', 'frontend', 'public', 'mock'),
  firebase: {
    projectId: (process.env.FIREBASE_PROJECT_ID || '').trim(),
    clientEmail: (process.env.FIREBASE_CLIENT_EMAIL || '').trim(),
    privateKey: (process.env.FIREBASE_PRIVATE_KEY || '').replace(/\\n/g, '\n').trim(),
    collectionName: (process.env.FIRESTORE_JOBS_COLLECTION || 'analysis_jobs').trim(),
  },
};
