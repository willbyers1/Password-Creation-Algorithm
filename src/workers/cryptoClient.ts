/**
 * Main-thread side of the crypto worker.
 *
 * Only one job runs at a time. Starting a new job, or calling cancel(), terminates the
 * worker if a job is still in flight (so a slow Argon2 run stops burning CPU) and the
 * stale promise is rejected with a CancelledError that callers simply ignore.
 */
import type { AlgorithmResult, ComputeRequest } from '../algorithms/compute';
import type { WorkerResponse } from './protocol';

export class CancelledError extends Error {
  constructor() {
    super('Job cancelled');
    this.name = 'CancelledError';
  }
}

interface PendingJob {
  jobId: number;
  resolve: (result: AlgorithmResult) => void;
  reject: (error: Error) => void;
}

export class CryptoClient {
  private worker: Worker | null = null;
  private pending: PendingJob | null = null;
  private nextJobId = 1;

  run(request: ComputeRequest): Promise<AlgorithmResult> {
    this.cancel();
    const worker = this.ensureWorker();
    const jobId = this.nextJobId++;
    return new Promise<AlgorithmResult>((resolve, reject) => {
      this.pending = { jobId, resolve, reject };
      try {
        worker.postMessage({ type: 'compute', jobId, request });
      } catch (error) {
        this.pending = null;
        reject(error instanceof Error ? error : new Error('Could not send the job to the crypto worker'));
      }
    });
  }

  /** Abort the in-flight job, if any. */
  cancel(): void {
    if (!this.pending) return;
    const job = this.pending;
    this.pending = null;
    this.destroyWorker();
    job.reject(new CancelledError());
  }

  dispose(): void {
    this.cancel();
    this.destroyWorker();
  }

  private ensureWorker(): Worker {
    if (this.worker) return this.worker;
    if (typeof Worker === 'undefined') throw new Error('This browser does not support Web Workers.');
    const worker = new Worker(new URL('./crypto.worker.ts', import.meta.url), { type: 'module' });
    worker.addEventListener('message', (event: MessageEvent<WorkerResponse>) => this.handleMessage(event.data));
    worker.addEventListener('error', (event) => {
      event.preventDefault();
      this.failPending(event.message || 'The crypto worker failed to start.');
      this.destroyWorker();
    });
    worker.addEventListener('messageerror', () => this.failPending('The crypto worker sent an unreadable message.'));
    this.worker = worker;
    return worker;
  }

  private handleMessage(message: WorkerResponse): void {
    const job = this.pending;
    if (!job || message.jobId !== job.jobId) return; // stale job: ignore
    this.pending = null;
    if (message.type === 'result') job.resolve(message.result);
    else job.reject(new Error(message.message));
  }

  private failPending(reason: string): void {
    const job = this.pending;
    if (!job) return;
    this.pending = null;
    job.reject(new Error(reason));
  }

  private destroyWorker(): void {
    this.worker?.terminate();
    this.worker = null;
  }
}
