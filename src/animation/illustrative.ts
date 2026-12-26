/**
 * Deterministic pseudo-random frames for the "illustrative" intermediate states of algorithms
 * whose internals we do not trace (PBKDF2, bcrypt, scrypt, Argon2id, AES). Frames are seeded
 * from the real output bytes (or the salt before the output exists), so a replay looks identical,
 * and in the final stretch they converge onto the real output bytes.
 */

/** FNV-1a over bytes, mixed with an extra integer. */
export function seedFrom(bytes: ArrayLike<number>, extra = 0): number {
  let h = 0x811c9dc5 ^ extra;
  for (let i = 0; i < bytes.length; i++) {
    h ^= bytes[i] & 0xff;
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Byte values for frame `step`. */
export function illustrativeBytes(seed: number, step: number, count: number): number[] {
  const rand = mulberry32(seed ^ Math.imul(step + 1, 0x9e3779b1));
  return Array.from({ length: count }, () => Math.floor(rand() * 256));
}

/** Replace the first round(t * n) cells of `frame` with the real target bytes (t in 0..1). */
export function convergeBytes(frame: number[], target: ArrayLike<number>, t: number): number[] {
  if (target.length === 0 || t <= 0) return frame;
  const lockedCells = Math.round(Math.min(1, t) * frame.length);
  return frame.map((b, i) => (i < lockedCells ? target[i % target.length] : b));
}

/** A random glyph for an unlocked reveal character, stable within a ~60 ms tick. */
export function scrambleGlyph(alphabet: string, index: number, tick: number, seed: number): string {
  const rand = mulberry32(seed ^ Math.imul(index + 1, 0x85ebca6b) ^ Math.imul(tick + 1, 0xc2b2ae35));
  return alphabet[Math.floor(rand() * alphabet.length)];
}

export const HEX_ALPHABET = '0123456789abcdef';
export const BASE64_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
export const BCRYPT_ALPHABET = './ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';

export const byteToHex = (b: number) => b.toString(16).padStart(2, '0');
