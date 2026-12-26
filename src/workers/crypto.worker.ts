/**
 * Runs the real cryptography off the main thread so the animation never stutters.
 * Nothing is logged or stored: the password exists only in this message's memory.
 */
import { computeAlgorithm } from '../algorithms/compute';
import type { ComputeMessage, WorkerResponse } from './protocol';

const reply = (message: WorkerResponse) => self.postMessage(message);

self.addEventListener('message', (event: MessageEvent<ComputeMessage>) => {
  const data = event.data;
  if (!data || data.type !== 'compute') return;
  const { jobId, request } = data;
  computeAlgorithm(request).then(
    (result) => reply({ type: 'result', jobId, result }),
    (error: unknown) =>
      reply({
        type: 'error',
        jobId,
        message: error instanceof Error ? error.message : 'Unknown error in the crypto worker',
      }),
  );
});
