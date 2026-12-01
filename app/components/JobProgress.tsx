'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';

import type { JobStatus } from '@/lib/db/schema';
import { retryJob } from './actions';

type Snapshot = { status: JobStatus; step: string | null; progress: number; error: string | null };

// `retry` is false for readers who may see a book but not change it.
export default function JobProgress({ id, initial, retry = true }: { id: string; initial: Snapshot; retry?: boolean }) {
  const router = useRouter();
  const [job, setJob] = useState(initial);
  const lastStep = useRef(initial.step);
  const active = job.status === 'queued' || job.status === 'running';

  useEffect(() => {
    if (!active) return;
    let stopped = false;
    const timer = setInterval(async () => {
      const response = await fetch(`/api/jobs/${id}`, { cache: 'no-store' }).catch(() => null);
      if (!response?.ok || stopped) return;
      const next: Snapshot = await response.json();
      setJob(next);
      // Re-render the server page only when the worker finished a step.
      if (next.step !== lastStep.current || next.status === 'done' || next.status === 'failed') {
        lastStep.current = next.step;
        router.refresh();
      }
    }, 1500);
    return () => { stopped = true; clearInterval(timer); };
  }, [active, id, router]);

  if (job.status === 'failed' && !retry) return <p className="progress error">{job.error}</p>;
  if (job.status === 'failed') {
    return (
      <form className="progress" action={async () => { await retryJob(id); setJob({ ...job, status: 'queued', error: null }); }}>
        <p className="error">{job.error}</p>
        <button className="text-link link-button">Retry</button>
      </form>
    );
  }
  if (!active) return null;
  return (
    <div className="progress" role="status">
      <div className="range-line">
        <span>{job.step ?? 'Queued'}</span>
        <span className="math-value">{Math.round(job.progress * 100)}%</span>
      </div>
      <div className="bar"><i style={{ width: `${job.progress * 100}%` }} /></div>
    </div>
  );
}
