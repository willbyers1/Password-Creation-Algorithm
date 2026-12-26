/**
 * Shared types and helpers for Merkle-Damgard style hash functions (MD5, SHA-1, SHA-2):
 * message padding and the per-round trace recorded by the reference implementations.
 */

export interface CompressionTrace {
  /** Names of the working variables, e.g. ['A','B','C','D'] or ['a',...,'h']. */
  wordNames: string[];
  /** Hex characters per word (8 for 32-bit words, 16 for 64-bit words). */
  wordHexLength: number;
  roundsPerBlock: number;
  blocks: number;
  /** Working variables at the start of each block (before round 1). */
  initial: string[][];
  /** Working variables after every round, flattened over all blocks: length = blocks * roundsPerBlock. */
  steps: string[][];
  /** Name of the round function used in each round of a block (e.g. F/G/H/I for MD5). */
  roundFunctions: string[];
  /** Chaining value after the final block (the digest, as words). */
  final: string[];
}

export interface PaddingLayout {
  padded: Uint8Array;
  blockBytes: number;
  messageBytes: number;
  /** Index of the 0x80 byte that carries the single appended '1' bit. */
  oneBitIndex: number;
  /** First index of the trailing message-length field. */
  lengthStart: number;
  blocks: number;
}

/**
 * Merkle-Damgard padding: append a '1' bit (0x80), zeros, then the message length in bits.
 * MD5 stores the length little-endian; the SHA family stores it big-endian.
 */
export function padMessage(
  message: Uint8Array,
  blockBytes: 64 | 128,
  lengthFieldBytes: 8 | 16,
  littleEndian: boolean,
): PaddingLayout {
  const minLength = message.length + 1 + lengthFieldBytes;
  const total = Math.ceil(minLength / blockBytes) * blockBytes;
  const padded = new Uint8Array(total);
  padded.set(message);
  padded[message.length] = 0x80;

  // Bit length can exceed 2^32 only for gigantic inputs; use BigInt to be exact anyway.
  let bitLength = BigInt(message.length) * 8n;
  const lengthStart = total - lengthFieldBytes;
  for (let i = 0; i < lengthFieldBytes; i++) {
    const byte = Number(bitLength & 0xffn);
    bitLength >>= 8n;
    if (littleEndian) padded[lengthStart + i] = byte;
    else padded[total - 1 - i] = byte;
  }

  return {
    padded,
    blockBytes,
    messageBytes: message.length,
    oneBitIndex: message.length,
    lengthStart,
    blocks: total / blockBytes,
  };
}

/** Which part of the padded message a byte belongs to; used by the visualization. */
export type PaddingSegment = 'message' | 'one' | 'zero' | 'length';

export function paddingSegment(layout: PaddingLayout, index: number): PaddingSegment {
  if (index < layout.messageBytes) return 'message';
  if (index === layout.oneBitIndex) return 'one';
  if (index >= layout.lengthStart) return 'length';
  return 'zero';
}

/**
 * Which working variables were freshly computed in a round (as opposed to merely shifted
 * into a new slot). For SHA-2 that is `a` and `e`, for MD5 `B`, for SHA-1 `a` and the rotated `c`.
 */
export function freshWords(previous: string[], current: string[]): boolean[] {
  return current.map((word) => !previous.includes(word));
}
