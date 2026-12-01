import { existsSync, readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';

// Re-read .env before each job so edited keys apply without a restart.
function loadEnv() {
  if (existsSync('.env')) Object.assign(process.env, parseEnv(readFileSync('.env', 'utf8')));
}

loadEnv();

const { claimNextJob, finishJob, requeueRunning } = await import('@/lib/jobs');
const { handlers } = await import('./handlers');

const POLL_MS = 1000;
let stopping = false;

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => { stopping = true; process.exit(0); });
}

requeueRunning();
console.log('[worker] ready');

while (!stopping) {
  const job = claimNextJob();
  if (!job) {
    await new Promise(resolve => setTimeout(resolve, POLL_MS));
    continue;
  }
  loadEnv();
  console.log(`[worker] ${job.kind} ${job.id} started`);
  try {
    await handlers[job.kind](job);
    finishJob(job.id);
    console.log(`[worker] ${job.kind} ${job.id} done`);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    finishJob(job.id, message);
    console.error(`[worker] ${job.kind} ${job.id} failed:`, error);
  }
}
