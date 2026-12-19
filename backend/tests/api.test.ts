import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import { createApp } from '../src/app.js';
import type { Account, AiExplanation, AnalyzeJob, Cluster } from '../src/types/index.js';

function startTestServer(): Promise<{ server: http.Server; baseUrl: string }> {
  const app = createApp();
  return new Promise((resolve) => {
    const server = http.createServer(app);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address() as AddressInfo;
      resolve({ server, baseUrl: `http://127.0.0.1:${port}` });
    });
  });
}

async function pollUntilDone(baseUrl: string, jobId: string): Promise<AnalyzeJob> {
  let statusBody: AnalyzeJob = { job_id: jobId, status: 'queued' };
  for (let i = 0; i < 25 && statusBody.status !== 'done'; i += 1) {
    await new Promise((r) => setTimeout(r, 200));
    const pollRes = await fetch(`${baseUrl}/analyze/${encodeURIComponent(jobId)}`);
    assert.equal(pollRes.status, 200);
    statusBody = (await pollRes.json()) as AnalyzeJob;
  }
  assert.equal(statusBody.status, 'done');
  return statusBody;
}

test('GET /health and baseline mock endpoints return valid data', async () => {
  const { server, baseUrl } = await startTestServer();
  try {
    const healthRes = await fetch(`${baseUrl}/health`);
    assert.equal(healthRes.status, 200);
    const health = (await healthRes.json()) as {
      status: string;
      ai_mode: string;
      auth_mode: string;
      storage: string;
    };
    assert.equal(health.status, 'ok');
    assert.equal(health.ai_mode, 'offline');
    assert.equal(health.auth_mode, 'demo');
    assert.equal(health.storage, 'local');

    for (const endpoint of [
      '/accounts',
      '/clusters',
      '/graph',
      '/metrics',
      '/pr-curve',
      '/reason-codes',
    ]) {
      const res = await fetch(`${baseUrl}${endpoint}`);
      assert.equal(res.status, 200, `${endpoint} should return 200`);
      const body = await res.json();
      assert.ok(body, `${endpoint} should return JSON body`);
    }
  } finally {
    server.close();
  }
});

test('POST /analyze detects multiple clusters, persists job, and serves AI explain', async () => {
  const { server, baseUrl } = await startTestServer();
  try {
    // Two disconnected fraud rings: Ring A (AC1..AC3) and Ring B (AC4..AC6)
    const csvContent = [
      'txn_id,timestamp,source_account,target_account,amount,source_bank,target_bank',
      'TXN-1,2025-03-01T08:00:00Z,AC100001,AC100002,9500,Northstar Bank,Meridian Financial',
      'TXN-2,2025-03-01T08:05:00Z,AC100002,AC100003,9200,Meridian Financial,Atlas Credit Union',
      'TXN-3,2025-03-01T08:08:00Z,AC100003,AC100001,9100,Atlas Credit Union,Northstar Bank',
      'TXN-4,2025-03-01T09:00:00Z,AC200001,AC200002,4800,Pioneer Bank,Crescent National',
      'TXN-5,2025-03-01T09:05:00Z,AC200002,AC200003,4700,Crescent National,Northstar Bank',
      'TXN-6,2025-03-01T09:10:00Z,AC200003,AC200001,4600,Northstar Bank,Pioneer Bank',
    ].join('\n');

    const form = new FormData();
    form.append('file', new Blob([csvContent], { type: 'text/csv' }), 'rings.csv');

    const startRes = await fetch(`${baseUrl}/analyze`, { method: 'POST', body: form });
    assert.equal(startRes.status, 202);
    const job = (await startRes.json()) as AnalyzeJob;
    await pollUntilDone(baseUrl, job.job_id);

    const clustersRes = await fetch(
      `${baseUrl}/clusters?job_id=${encodeURIComponent(job.job_id)}`
    );
    assert.equal(clustersRes.status, 200);
    const clusters = (await clustersRes.json()) as Cluster[];
    assert.equal(clusters.length, 2);
    assert.equal(clusters[0].pattern, 'cycle');

    const jobsRes = await fetch(`${baseUrl}/jobs`);
    assert.equal(jobsRes.status, 200);
    const jobsList = (await jobsRes.json()) as AnalyzeJob[];
    assert.ok(jobsList.some((j) => j.job_id === job.job_id && j.status === 'done'));

    const accountsRes = await fetch(
      `${baseUrl}/accounts?job_id=${encodeURIComponent(job.job_id)}`
    );
    const accounts = (await accountsRes.json()) as Account[];
    assert.equal(accounts.length, 6);

    const explainRes = await fetch(
      `${baseUrl}/ai/explain/AC100002?job_id=${encodeURIComponent(job.job_id)}`
    );
    assert.equal(explainRes.status, 200);
    const explain = (await explainRes.json()) as AiExplanation;
    assert.equal(explain.account_id, 'AC100002');
    assert.equal(explain.mode, 'offline');
  } finally {
    server.close();
  }
});

test('POST /analyze processes frontend sample_transactions.csv', async () => {
  const { server, baseUrl } = await startTestServer();
  try {
    const samplePath = path.resolve(
      process.cwd(),
      '..',
      'frontend',
      'public',
      'samples',
      'sample_transactions.csv'
    );
    const csvBuffer = await fs.readFile(samplePath);
    const form = new FormData();
    form.append('file', new Blob([csvBuffer], { type: 'text/csv' }), 'sample_transactions.csv');

    const startRes = await fetch(`${baseUrl}/analyze`, { method: 'POST', body: form });
    assert.equal(startRes.status, 202);
    const job = (await startRes.json()) as AnalyzeJob;
    await pollUntilDone(baseUrl, job.job_id);

    const accountsRes = await fetch(
      `${baseUrl}/accounts?job_id=${encodeURIComponent(job.job_id)}`
    );
    const accounts = (await accountsRes.json()) as Account[];
    assert.ok(accounts.length >= 40);

    const clustersRes = await fetch(
      `${baseUrl}/clusters?job_id=${encodeURIComponent(job.job_id)}`
    );
    const clusters = (await clustersRes.json()) as Cluster[];
    assert.ok(clusters.length >= 1);
    assert.equal(clusters[0].pattern, 'cycle');
  } finally {
    server.close();
  }
});

test('POST /auth/send-otp and /auth/verify-otp validate 10-digit phone OTP flow', async () => {
  const { server, baseUrl } = await startTestServer();
  try {
    const sendRes = await fetch(`${baseUrl}/auth/send-otp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone: '9876543210' }),
    });
    assert.equal(sendRes.status, 200);
    const { demoOtp } = (await sendRes.json()) as { demoOtp: string };
    assert.match(demoOtp, /^\d{6}$/);

    const badVerify = await fetch(`${baseUrl}/auth/verify-otp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone: '9876543210', otp: '000000' }),
    });
    assert.equal(badVerify.status, 401);

    const okVerify = await fetch(`${baseUrl}/auth/verify-otp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone: '9876543210', otp: demoOtp }),
    });
    assert.equal(okVerify.status, 200);
    const verified = (await okVerify.json()) as { valid: boolean; token: string };
    assert.equal(verified.valid, true);
    assert.ok(verified.token.startsWith('cb_'));
  } finally {
    server.close();
  }
});

test('POST /analyze rejects CSV missing required columns', async () => {
  const { server, baseUrl } = await startTestServer();
  try {
    const form = new FormData();
    form.append('file', new Blob(['id,amount\n1,100'], { type: 'text/csv' }), 'bad.csv');

    const res = await fetch(`${baseUrl}/analyze`, { method: 'POST', body: form });
    assert.equal(res.status, 400);
    const body = (await res.json()) as { error: string };
    assert.match(body.error, /Missing required CSV columns/);
  } finally {
    server.close();
  }
});

test('GET /users/:phone inserts user on first fetch and POST /users updates it', async () => {
  const { server, baseUrl } = await startTestServer();
  try {
    const firstRes = await fetch(`${baseUrl}/users/9998887776`);
    assert.equal(firstRes.status, 200);
    const created = (await firstRes.json()) as {
      phone: string;
      name: string;
      role: string;
      created_at?: string;
    };
    assert.equal(created.phone, '9998887776');
    assert.equal(created.role, 'analyst');
    assert.ok(created.created_at);

    const saveRes = await fetch(`${baseUrl}/users`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        phone: '9998887776',
        name: 'Priya Sharma',
        email: 'priya@northstar.example',
        organization: 'Northstar Bank',
        role: 'admin',
      }),
    });
    assert.equal(saveRes.status, 200);
    const updated = (await saveRes.json()) as { name: string; role: string };
    assert.equal(updated.name, 'Priya Sharma');
    assert.equal(updated.role, 'admin');
  } finally {
    server.close();
  }
});

test('GET /analyze/:jobId/stream emits real-time SSE job updates until done', async () => {
  const { server, baseUrl } = await startTestServer();
  try {
    const csvContent = [
      'txn_id,timestamp,source_account,target_account,amount,source_bank,target_bank',
      'TXN-1,2025-03-01T08:00:00Z,AC100001,AC100002,9500,Northstar Bank,Meridian Financial',
    ].join('\n');

    const form = new FormData();
    form.append('file', new Blob([csvContent], { type: 'text/csv' }), 'stream.csv');

    const startRes = await fetch(`${baseUrl}/analyze`, { method: 'POST', body: form });
    assert.equal(startRes.status, 202);
    const job = (await startRes.json()) as AnalyzeJob;

    const streamRes = await fetch(
      `${baseUrl}/analyze/${encodeURIComponent(job.job_id)}/stream`
    );
    assert.equal(streamRes.status, 200);
    assert.match(streamRes.headers.get('content-type') || '', /text\/event-stream/);

    const bodyText = await streamRes.text();
    const events = bodyText
      .split('\n\n')
      .map((chunk) => chunk.replace(/^data:\s*/, '').trim())
      .filter(Boolean)
      .map((json) => JSON.parse(json) as AnalyzeJob);

    assert.ok(events.length >= 2);
    assert.equal(events[events.length - 1].status, 'done');
  } finally {
    server.close();
  }
});

test('Security headers, OTP brute-force lockout, and negative amount rejection work', async () => {
  const { server, baseUrl } = await startTestServer();
  try {
    const healthRes = await fetch(`${baseUrl}/health`);
    assert.equal(healthRes.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(healthRes.headers.get('x-frame-options'), 'DENY');
    assert.equal(healthRes.headers.get('x-powered-by'), null);

    // OTP brute-force lockout after 5 wrong attempts
    const sendRes = await fetch(`${baseUrl}/auth/send-otp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone: '9111222333' }),
    });
    const { demoOtp } = (await sendRes.json()) as { demoOtp: string };
    const wrongOtp = demoOtp === '000000' ? '111111' : '000000';
    for (let i = 0; i < 5; i += 1) {
      const bad = await fetch(`${baseUrl}/auth/verify-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: '9111222333', otp: wrongOtp }),
      });
      assert.equal(bad.status, 401);
    }
    // Even the real OTP is now invalidated
    const locked = await fetch(`${baseUrl}/auth/verify-otp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone: '9111222333', otp: demoOtp }),
    });
    assert.equal(locked.status, 401);

    // Negative CSV amount rejected
    const badCsv = [
      'txn_id,timestamp,source_account,target_account,amount,source_bank,target_bank',
      'TXN-1,2025-03-01T08:00:00Z,AC1,AC2,-500,Northstar Bank,Pioneer Bank',
    ].join('\n');
    const form = new FormData();
    form.append('file', new Blob([badCsv], { type: 'text/csv' }), 'neg.csv');
    const negRes = await fetch(`${baseUrl}/analyze`, { method: 'POST', body: form });
    assert.equal(negRes.status, 400);
  } finally {
    server.close();
  }
});

test('POST /auth/firebase validates idToken and reports unconfigured Firebase cleanly', async () => {
  const { server, baseUrl } = await startTestServer();
  try {
    const missingRes = await fetch(`${baseUrl}/auth/firebase`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    assert.equal(missingRes.status, 400);

    const unconfiguredRes = await fetch(`${baseUrl}/auth/firebase`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken: 'fake-token' }),
    });
    assert.equal(unconfiguredRes.status, 503);
  } finally {
    server.close();
  }
});
