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
import { getJob, getJobData, listJobs, startAnalysisJob } from './services/jobStore.js';
import { explainAccountWithAI } from './services/aiService.js';
import { isFirestoreEnabled } from './services/firestoreService.js';
import { sendOtpForPhone, verifyOtpForPhone } from './services/authService.js';
import { parseTransactionsCsv } from './utils/csv.js';
import type { AnalysisData } from './types/index.js';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 25 * 1024 * 1024 },
});

function createRateLimiter(maxRequests = 120, windowMs = 60_000) {
  const hits = new Map<string, { count: number; resetAt: number }>();
  return (req: Request, res: Response, next: NextFunction) => {
    if (req.path === '/health') return next();
    const key = req.ip || 'local';
    const now = Date.now();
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

export function createApp(): Express {
  const app = express();

  app.use(
    cors({
      origin: config.corsOrigin,
    })
  );
  app.use(express.json());
  app.use(createRateLimiter());

  app.get('/health', (_req: Request, res: Response) => {
    res.json({
      status: 'ok',
      ai_mode: config.aiMode,
      storage: isFirestoreEnabled() ? 'firestore' : 'local',
      port: config.port,
    });
  });

  app.post('/auth/send-otp', (req: Request, res: Response) => {
    try {
      const phone = String((req.body as { phone?: string })?.phone ?? '').trim();
      const result = sendOtpForPhone(phone);
      return res.json(result);
    } catch (err) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : 'Invalid phone number',
      });
    }
  });

  app.post('/auth/verify-otp', (req: Request, res: Response) => {
    const body = req.body as { phone?: string; otp?: string };
    const phone = String(body?.phone ?? '').trim();
    const otp = String(body?.otp ?? '').trim();
    const result = verifyOtpForPhone(phone, otp);
    if (!result.valid) {
      return res.status(401).json({ valid: false, error: 'Invalid or expired OTP' });
    }
    return res.json(result);
  });

  app.post('/analyze', upload.single('file'), (req: Request, res: Response) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: 'No CSV file provided under field "file"' });
      }
      const lowerName = req.file.originalname.toLowerCase();
      if (lowerName && !lowerName.endsWith('.csv')) {
        return res.status(400).json({ error: 'Only .csv files are supported' });
      }
      const transactions = parseTransactionsCsv(req.file.buffer);
      const job = startAnalysisJob(transactions);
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

  // Dummy AI explanation endpoint (ready for real-time LLM integration later)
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

  return app;
}
