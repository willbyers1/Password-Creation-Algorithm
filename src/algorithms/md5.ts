/**
 * A small, self-contained MD5 implementation (RFC 1321) that can record its working
 * variables after each of the 64 operations per block.
 *
 * MD5 is broken and must never be used to store passwords; it is here to show why.
 */
import { word32Hex } from './encoding';
import { padMessage, type CompressionTrace } from './trace';

/** Per-round left-rotation amounts. */
const S: readonly number[] = [
  7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22,
  5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20,
  4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23,
  6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21,
];

/** K[i] = floor(|sin(i + 1)| * 2^32), exactly as defined in RFC 1321. */
const K: readonly number[] = Array.from(
  { length: 64 },
  (_, i) => Math.floor(Math.abs(Math.sin(i + 1)) * 2 ** 32) >>> 0,
);

const INIT: readonly number[] = [0x67452301, 0xefcdab89, 0x98badcfe, 0x10325476];

const ROUND_FUNCTIONS = Array.from({ length: 64 }, (_, i) => ['F', 'G', 'H', 'I'][Math.floor(i / 16)]);

const rotl = (x: number, n: number) => ((x << n) | (x >>> (32 - n))) >>> 0;

export interface Md5Output {
  digest: Uint8Array;
  trace?: CompressionTrace;
}

export function md5(message: Uint8Array, recordTrace = false): Md5Output {
  const layout = padMessage(message, 64, 8, true);
  const { padded } = layout;
  const h: number[] = [...INIT];

  const trace: CompressionTrace | undefined = recordTrace
    ? {
        wordNames: ['A', 'B', 'C', 'D'],
        wordHexLength: 8,
        roundsPerBlock: 64,
        blocks: layout.blocks,
        initial: [],
        steps: [],
        roundFunctions: ROUND_FUNCTIONS,
        final: [],
      }
    : undefined;

  const M = new Uint32Array(16);
  for (let block = 0; block < layout.blocks; block++) {
    const base = block * 64;
    for (let j = 0; j < 16; j++) {
      const o = base + j * 4;
      M[j] = (padded[o] | (padded[o + 1] << 8) | (padded[o + 2] << 16) | (padded[o + 3] << 24)) >>> 0;
    }

    let [a, b, c, d] = h;
    trace?.initial.push([a, b, c, d].map(word32Hex));

    for (let i = 0; i < 64; i++) {
      let f: number;
      let g: number;
      if (i < 16) {
        f = (b & c) | (~b & d);
        g = i;
      } else if (i < 32) {
        f = (d & b) | (~d & c);
        g = (5 * i + 1) % 16;
      } else if (i < 48) {
        f = b ^ c ^ d;
        g = (3 * i + 5) % 16;
      } else {
        f = c ^ (b | ~d);
        g = (7 * i) % 16;
      }
      const sum = (a + (f >>> 0) + K[i] + M[g]) >>> 0;
      const next = (b + rotl(sum, S[i])) >>> 0;
      a = d;
      d = c;
      c = b;
      b = next;
      trace?.steps.push([a, b, c, d].map(word32Hex));
    }

    h[0] = (h[0] + a) >>> 0;
    h[1] = (h[1] + b) >>> 0;
    h[2] = (h[2] + c) >>> 0;
    h[3] = (h[3] + d) >>> 0;
  }

  const digest = new Uint8Array(16);
  for (let i = 0; i < 4; i++) {
    digest[i * 4] = h[i] & 0xff;
    digest[i * 4 + 1] = (h[i] >>> 8) & 0xff;
    digest[i * 4 + 2] = (h[i] >>> 16) & 0xff;
    digest[i * 4 + 3] = (h[i] >>> 24) & 0xff;
  }
  if (trace) trace.final = h.map(word32Hex);
  return { digest, trace };
}
