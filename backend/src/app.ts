import express, {
  type Express,
  type NextFunction,
  type Request,
  type Response,
} from 'express';
import cors from 'cors';
import multer from 'multer';
import { config } from './config.js';
import { getMockBaseline } from './services/mockStore.js';
import {
  getJob,
  getJobData,
  jobEvents,
  listJobs,
  startAnalysisJob,
} from './services/jobStore.js';
import { explainAccountWithAI } from './services/aiService.js';
import { isFirestoreEnabled, verifyFirebaseIdToken } from './services/firestoreService.js';
import { sendOtpForPhone, verifyOtpForPhone } from './services/authService.js';
import { getOrInsertUser, saveUser } from './services/userStore.js';
import { parseTransactionsCsv } from './utils/csv.js';
import type { AnalysisData, AnalyzeJob, UserProfile } from './types/index.js';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 25 * 1024 * 1024 },
});

function createRateLimiter(maxRequests = 120, windowMs = 60_000) {
  const hits = new Map<string, { count: number; resetAt: number }>();
  return (req: Request, res: Response, next: NextFunction) => {
    if (req.path === '/health') return next();
    const now = Date.now();
    if (hits.size > 1000) {
      for (const [k, v] of hits) {
        if (now > v.resetAt) hits.delete(k);
      }
    }
    const key = req.ip || 'local';
    const record = hits.get(key);
    if (!record || now > record.resetAt) {
      hits.set(key, { count: 1, resetAt: now + windowMs });
      return next();
    }
    record.count += 1;
    if (record.count > maxRequests) {
      return res.status(429).json({ error: 'Too many requests, please slow down' });
    }
    return next();
  };
}

function securityHeaders(_req: Request, res: Response, next: NextFunction) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  next();
}

export function createApp(): Express {
  const app = express();
  app.disable('x-powered-by');
  app.use(securityHeaders);

  const allowedOrigins = config.corsOrigin
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  app.use(
    cors({
      origin: allowedOrigins.includes('*') ? '*' : allowedOrigins,
      methods: ['GET', 'POST', 'OPTIONS'],
    })
  );
  app.use(express.json({ limit: '100kb' }));
  app.use(createRateLimiter(120, 60_000));

  const strictLimiter = createRateLimiter(30, 60_000);

  app.get('/health', (_req: Request, res: Response) => {
    res.json({
      status: 'ok',
      ai_mode: config.aiMode,
      auth_mode: config.authMode,
      storage: isFirestoreEnabled() ? 'firestore' : 'local',
      port: config.port,
    });
  });

  app.post('/auth/send-otp', strictLimiter, (req: Request, res: Response) => {
    try {
      const phone = String((req.body as { phone?: string })?.phone ?? '').trim();
      const result = sendOtpForPhone(phone);
      if (config.authMode === 'live') {
        return res.json({ mode: 'live', sent: true });
      }
      return res.json({ mode: 'demo', demoOtp: result.demoOtp });
    } catch (err) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : 'Invalid phone number',
      });
    }
  });

  app.post('/auth/firebase', strictLimiter, async (req: Request, res: Response) => {
    try {
      const idToken = String((req.body as { idToken?: string })?.idToken ?? '').trim();
      if (!idToken) {
        return res.status(400).json({ error: 'Firebase idToken is required' });
      }
      const decoded = await verifyFirebaseIdToken(idToken);
      if (!decoded) {
        return res.status(503).json({
          error: 'Firebase Auth is not configured on the backend (.env missing credentials)',
        });
      }
      const userId = (decoded.phone || decoded.uid).replace(/^\+/, '');
      const user = await getOrInsertUser(userId);
      return res.json({ valid: true, mode: 'live', user });
    } catch {
      return res.status(401).json({ valid: false, error: 'Invalid Firebase ID token' });
    }
  });

  app.post('/auth/verify-otp', strictLimiter, (req: Request, res: Response) => {
    const body = req.body as { phone?: string; otp?: string };
    const phone = String(body?.phone ?? '').trim();
    const otp = String(body?.otp ?? '').trim();
    const result = verifyOtpForPhone(phone, otp);
    if (!result.valid) {
      return res.status(401).json({ valid: false, error: 'Invalid or expired OTP' });
    }
    return res.json(result);
  });

  app.get('/users/:phone', async (req: Request, res: Response) => {
    try {
      const user = await getOrInsertUser(String(req.params.phone));
      return res.json(user);
    } catch (err) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : 'Invalid phone identifier',
      });
    }
  });

  app.post('/users', strictLimiter, async (req: Request, res: Response) => {
    try {
      const body = req.body as Partial<UserProfile>;
      if (!body?.phone) {
        return res.status(400).json({ error: 'User phone is required' });
      }
      const name = String(body.name ?? 'Alex Morgan').trim().slice(0, 120);
      const email = String(body.email ?? '').trim().slice(0, 160);
      const organization = String(body.organization ?? 'Northstar Bank')
        .trim()
        .slice(0, 120);
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return res.status(400).json({ error: 'Invalid email address' });
      }
      const saved = await saveUser({
        phone: String(body.phone),
        name,
        email,
        organization,
        role: body.role === 'admin' ? 'admin' : 'analyst',
      });
      return res.json(saved);
    } catch (err) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : 'Could not save user profile',
      });
    }
  });

  app.post('/analyze', strictLimiter, upload.single('file'), (req: Request, res: Response) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: 'No CSV file provided under field "file"' });
      }
      const lowerName = req.file.originalname.toLowerCase();
      if (lowerName && !lowerName.endsWith('.csv')) {
        return res.status(400).json({ error: 'Only .csv files are supported' });
      }
      const transactions = parseTransactionsCsv(req.file.buffer);
      const job = startAnalysisJob(transactions, req.file.originalname || 'transactions.csv');
      return res.status(202).json(job);
    } catch (err) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : 'Invalid CSV upload',
      });
    }
  });

  app.get('/jobs', async (_req: Request, res: Response) => {
    const allJobs = await listJobs();
    return res.json(allJobs);
  });

  app.get('/analyze/:jobId/stream', async (req: Request, res: Response) => {
    const jobId = String(req.params.jobId);
    const job = await getJob(jobId);
    if (!job) {
      return res.status(404).json({ error: 'Analysis job not found' });
    }

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const safetyTimeout = setTimeout(() => {
      cleanup();
      res.end();
    }, 5 * 60 * 1000);

    const sendEvent = (payload: AnalyzeJob) => {
      res.write(`data: ${JSON.stringify(payload)}\n\n`);
      if (payload.status === 'done' || payload.status === 'failed') {
        cleanup();
        res.end();
      }
    };

    const listener = (payload: AnalyzeJob) => sendEvent(payload);
    const cleanup = () => {
      clearTimeout(safetyTimeout);
      jobEvents.off(jobId, listener);
    };

    req.on('close', cleanup);
    jobEvents.on(jobId, listener);

    sendEvent({
      job_id: job.job_id,
      status: job.status,
      step: job.step,
      ...(job.error ? { error: job.error } : {}),
    });
  });

  app.get('/analyze/:jobId', async (req: Request, res: Response) => {
    const jobId = String(req.params.jobId);
    const job = await getJob(jobId);
    if (!job) {
      return res.status(404).json({ error: 'Analysis job not found' });
    }
    return res.json({
      job_id: job.job_id,
      status: job.status,
      step: job.step,
      ...(job.error ? { error: job.error } : {}),
    });
  });

  const datasetHandler =
    <K extends keyof AnalysisData>(key: K) =>
    async (req: Request, res: Response) => {
      try {
        const jobId = typeof req.query.job_id === 'string' ? req.query.job_id : '';
        if (jobId) {
          const jobData = await getJobData(jobId);
          if (!jobData) {
            return res
              .status(404)
              .json({ error: `No completed data found for job_id "${jobId}"` });
          }
          return res.json(jobData[key]);
        }

        const baseline = await getMockBaseline();
        return res.json(baseline[key]);
      } catch (err) {
        return res.status(500).json({
          error: err instanceof Error ? err.message : `Failed to load ${key}`,
        });
      }
    };

  app.get('/accounts', datasetHandler('accounts'));
  app.get('/clusters', datasetHandler('clusters'));
  app.get('/graph', datasetHandler('graph'));
  app.get('/metrics', datasetHandler('metrics'));
  app.get('/pr-curve', datasetHandler('pr_curve'));
  app.get('/reason-codes', datasetHandler('reason_codes'));

  // Offline / real-time AI explanation endpoint
  app.get('/ai/explain/:accountId', async (req: Request, res: Response) => {
    const jobId = typeof req.query.job_id === 'string' ? req.query.job_id : '';
    const accountId = String(req.params.accountId);
    const source = jobId ? await getJobData(jobId) : await getMockBaseline();
    if (!source) {
      return res.status(404).json({ error: `No data found for job_id "${jobId}"` });
    }
    const account = source.accounts.find((a) => a.id === accountId);
    if (!account) {
      return res.status(404).json({ error: `Account "${accountId}" not found` });
    }
    return res.json(explainAccountWithAI(account));
  });

  // Global error handler — returns clean JSON without leaking stack traces
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    const message = err instanceof Error ? err.message : 'Unexpected server error';
    res.status(400).json({ error: message });
  });

  return app;
}
