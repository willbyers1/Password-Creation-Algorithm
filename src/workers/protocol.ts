import type { AlgorithmResult, ComputeRequest } from '../algorithms/compute';

export interface ComputeMessage {
  type: 'compute';
  jobId: number;
  request: ComputeRequest;
}

export type WorkerResponse =
  | { type: 'result'; jobId: number; result: AlgorithmResult }
  | { type: 'error'; jobId: number; message: string };
