/** Everything the stage needs about one run, captured when "Generate" is pressed. */
import { utf8 } from '../algorithms/encoding';
import { getAlgorithm, type AlgorithmId, type AlgorithmInfo } from '../algorithms/registry';
import { padMessage, type PaddingLayout } from '../algorithms/trace';
import { describeChars, type CharInfo } from '../lib/password';
import { buildTimeline, type Timeline } from './timeline';

export interface RunData {
  id: number;
  info: AlgorithmInfo;
  chars: CharInfo[];
  byteLength: number;
  salt: Uint8Array;
  iv: Uint8Array;
  /** Merkle-Damgard padding layout for MD5/SHA (null for the other algorithms). */
  padding: PaddingLayout | null;
  timeline: Timeline;
  expectedLength: number;
}

function randomBytes(n: number): Uint8Array {
  const out = new Uint8Array(n);
  if (n > 0) crypto.getRandomValues(out);
  return out;
}

export function createRun(id: number, algorithm: AlgorithmId, password: string): RunData {
  const info = getAlgorithm(algorithm);
  const bytes = utf8(password);
  const padding = info.blockBytes
    ? padMessage(bytes, info.blockBytes, info.blockBytes === 128 ? 16 : 8, info.id === 'md5')
    : null;
  const expectedLength = info.outputLength(bytes.length);
  return {
    id,
    info,
    chars: describeChars(password),
    byteLength: bytes.length,
    salt: randomBytes(info.saltBytes),
    iv: randomBytes(info.ivBytes),
    padding,
    timeline: buildTimeline(expectedLength, info.realTrace ? 'mixing' : 'reveal'),
    expectedLength,
  };
}
