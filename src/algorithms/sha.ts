/**
 * SHA-1, SHA-256 and SHA-512.
 *
 * The real digest always comes from the Web Crypto API. Alongside it, an educational
 * reference implementation records the working variables after every round; its digest
 * is asserted to equal the Web Crypto result, so the animated intermediate values are real.
 *
 * The SHA-2 round constants are not typed in by hand: they are derived exactly, with BigInt
 * integer roots, from the fractional parts of the square/cube roots of the first primes
 * ("nothing-up-my-sleeve" numbers), just as FIPS 180-4 defines them.
 */
import { buf, word32Hex, word64Hex } from './encoding';
import { padMessage, type CompressionTrace } from './trace';

export type ShaVariant = 'SHA-1' | 'SHA-256' | 'SHA-512';

export async function webCryptoDigest(variant: ShaVariant, message: Uint8Array): Promise<Uint8Array> {
  const digest = await crypto.subtle.digest(variant, buf(message));
  return new Uint8Array(digest);
}

// ---------------------------------------------------------------------------
// Constants derived from primes
// ---------------------------------------------------------------------------

function firstPrimes(count: number): number[] {
  const primes: number[] = [];
  for (let n = 2; primes.length < count; n++) {
    if (primes.every((p) => p * p > n || n % p !== 0)) primes.push(n);
  }
  return primes;
}

function bitLength(n: bigint): number {
  return n.toString(2).length;
}

/** floor(n^(1/k)) for k = 2 or 3, exact for arbitrarily large BigInts (Newton's method). */
function integerRoot(n: bigint, k: 2n | 3n): bigint {
  if (n < 2n) return n;
  let x = 1n << BigInt(Math.ceil(bitLength(n) / Number(k)) + 1); // guaranteed >= the root
  for (;;) {
    const y = ((k - 1n) * x + n / x ** (k - 1n)) / k;
    if (y >= x) break;
    x = y;
  }
  while (x ** k > n) x -= 1n;
  while ((x + 1n) ** k <= n) x += 1n;
  return x;
}

/** First `bits` bits of the fractional part of the k-th root of p. */
function fractionalRootBits(p: number, k: 2n | 3n, bits: number): bigint {
  const scaled = integerRoot(BigInt(p) << (BigInt(bits) * k), k);
  return scaled & ((1n << BigInt(bits)) - 1n);
}

const PRIMES = firstPrimes(80);
const SHA256_K = PRIMES.slice(0, 64).map((p) => Number(fractionalRootBits(p, 3n, 32)));
const SHA256_H = PRIMES.slice(0, 8).map((p) => Number(fractionalRootBits(p, 2n, 32)));
const SHA512_K = PRIMES.map((p) => fractionalRootBits(p, 3n, 64));
const SHA512_H = PRIMES.slice(0, 8).map((p) => fractionalRootBits(p, 2n, 64));

const SHA1_H = [0x67452301, 0xefcdab89, 0x98badcfe, 0x10325476, 0xc3d2e1f0];
const SHA1_K = [0x5a827999, 0x6ed9eba1, 0x8f1bbcdc, 0xca62c1d6];

const rotl32 = (x: number, n: number) => ((x << n) | (x >>> (32 - n))) >>> 0;
const rotr32 = (x: number, n: number) => ((x >>> n) | (x << (32 - n))) >>> 0;
const MASK64 = (1n << 64n) - 1n;
const rotr64 = (x: bigint, n: bigint) => ((x >> n) | (x << (64n - n))) & MASK64;

function readWord32BE(bytes: Uint8Array, o: number): number {
  return ((bytes[o] << 24) | (bytes[o + 1] << 16) | (bytes[o + 2] << 8) | bytes[o + 3]) >>> 0;
}

function words32ToBytes(words: number[]): Uint8Array {
  const out = new Uint8Array(words.length * 4);
  words.forEach((w, i) => {
    out[i * 4] = w >>> 24;
    out[i * 4 + 1] = (w >>> 16) & 0xff;
    out[i * 4 + 2] = (w >>> 8) & 0xff;
    out[i * 4 + 3] = w & 0xff;
  });
  return out;
}

export interface ReferenceOutput {
  digest: Uint8Array;
  trace: CompressionTrace;
}

// ---------------------------------------------------------------------------
// SHA-1 reference
// ---------------------------------------------------------------------------

export function sha1Reference(message: Uint8Array): ReferenceOutput {
  const layout = padMessage(message, 64, 8, false);
  const h = [...SHA1_H];
  const trace: CompressionTrace = {
    wordNames: ['a', 'b', 'c', 'd', 'e'],
    wordHexLength: 8,
    roundsPerBlock: 80,
    blocks: layout.blocks,
    initial: [],
    steps: [],
    roundFunctions: Array.from({ length: 80 }, (_, i) => ['Ch', 'Parity', 'Maj', 'Parity'][Math.floor(i / 20)]),
    final: [],
  };
  const w = new Uint32Array(80);

  for (let block = 0; block < layout.blocks; block++) {
    const base = block * 64;
    for (let t = 0; t < 16; t++) w[t] = readWord32BE(layout.padded, base + t * 4);
    for (let t = 16; t < 80; t++) w[t] = rotl32(w[t - 3] ^ w[t - 8] ^ w[t - 14] ^ w[t - 16], 1);

    let [a, b, c, d, e] = h;
    trace.initial.push([a, b, c, d, e].map(word32Hex));
    for (let t = 0; t < 80; t++) {
      let f: number;
      if (t < 20) f = (b & c) | (~b & d);
      else if (t < 40) f = b ^ c ^ d;
      else if (t < 60) f = (b & c) | (b & d) | (c & d);
      else f = b ^ c ^ d;
      const temp = (rotl32(a, 5) + (f >>> 0) + e + SHA1_K[Math.floor(t / 20)] + w[t]) >>> 0;
      e = d;
      d = c;
      c = rotl32(b, 30);
      b = a;
      a = temp;
      trace.steps.push([a, b, c, d, e].map(word32Hex));
    }
    h[0] = (h[0] + a) >>> 0;
    h[1] = (h[1] + b) >>> 0;
    h[2] = (h[2] + c) >>> 0;
    h[3] = (h[3] + d) >>> 0;
    h[4] = (h[4] + e) >>> 0;
  }
  trace.final = h.map(word32Hex);
  return { digest: words32ToBytes(h), trace };
}

// ---------------------------------------------------------------------------
// SHA-256 reference
// ---------------------------------------------------------------------------

export function sha256Reference(message: Uint8Array): ReferenceOutput {
  const layout = padMessage(message, 64, 8, false);
  const h = [...SHA256_H];
  const trace: CompressionTrace = {
    wordNames: ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'],
    wordHexLength: 8,
    roundsPerBlock: 64,
    blocks: layout.blocks,
    initial: [],
    steps: [],
    roundFunctions: Array.from({ length: 64 }, () => 'Σ · Ch · Maj'),
    final: [],
  };
  const w = new Uint32Array(64);

  for (let block = 0; block < layout.blocks; block++) {
    const base = block * 64;
    for (let t = 0; t < 16; t++) w[t] = readWord32BE(layout.padded, base + t * 4);
    for (let t = 16; t < 64; t++) {
      const s0 = rotr32(w[t - 15], 7) ^ rotr32(w[t - 15], 18) ^ (w[t - 15] >>> 3);
      const s1 = rotr32(w[t - 2], 17) ^ rotr32(w[t - 2], 19) ^ (w[t - 2] >>> 10);
      w[t] = (w[t - 16] + s0 + w[t - 7] + s1) >>> 0;
    }

    let [a, b, c, d, e, f, g, hh] = h;
    trace.initial.push([a, b, c, d, e, f, g, hh].map(word32Hex));
    for (let t = 0; t < 64; t++) {
      const S1 = rotr32(e, 6) ^ rotr32(e, 11) ^ rotr32(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (hh + S1 + (ch >>> 0) + SHA256_K[t] + w[t]) >>> 0;
      const S0 = rotr32(a, 2) ^ rotr32(a, 13) ^ rotr32(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = ((S0 >>> 0) + (maj >>> 0)) >>> 0;
      hh = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
      trace.steps.push([a, b, c, d, e, f, g, hh].map(word32Hex));
    }
    const vars = [a, b, c, d, e, f, g, hh];
    for (let i = 0; i < 8; i++) h[i] = (h[i] + vars[i]) >>> 0;
  }
  trace.final = h.map(word32Hex);
  return { digest: words32ToBytes(h), trace };
}

// ---------------------------------------------------------------------------
// SHA-512 reference (64-bit words via BigInt)
// ---------------------------------------------------------------------------

export function sha512Reference(message: Uint8Array): ReferenceOutput {
  const layout = padMessage(message, 128, 16, false);
  const h = [...SHA512_H];
  const trace: CompressionTrace = {
    wordNames: ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'],
    wordHexLength: 16,
    roundsPerBlock: 80,
    blocks: layout.blocks,
    initial: [],
    steps: [],
    roundFunctions: Array.from({ length: 80 }, () => 'Σ · Ch · Maj'),
    final: [],
  };
  const w: bigint[] = new Array(80).fill(0n);

  for (let block = 0; block < layout.blocks; block++) {
    const base = block * 128;
    for (let t = 0; t < 16; t++) {
      let v = 0n;
      for (let i = 0; i < 8; i++) v = (v << 8n) | BigInt(layout.padded[base + t * 8 + i]);
      w[t] = v;
    }
    for (let t = 16; t < 80; t++) {
      const s0 = rotr64(w[t - 15], 1n) ^ rotr64(w[t - 15], 8n) ^ (w[t - 15] >> 7n);
      const s1 = rotr64(w[t - 2], 19n) ^ rotr64(w[t - 2], 61n) ^ (w[t - 2] >> 6n);
      w[t] = (w[t - 16] + s0 + w[t - 7] + s1) & MASK64;
    }

    let [a, b, c, d, e, f, g, hh] = h;
    trace.initial.push([a, b, c, d, e, f, g, hh].map(word64Hex));
    for (let t = 0; t < 80; t++) {
      const S1 = rotr64(e, 14n) ^ rotr64(e, 18n) ^ rotr64(e, 41n);
      const ch = (e & f) ^ (~e & MASK64 & g);
      const temp1 = (hh + S1 + ch + SHA512_K[t] + w[t]) & MASK64;
      const S0 = rotr64(a, 28n) ^ rotr64(a, 34n) ^ rotr64(a, 39n);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) & MASK64;
      hh = g;
      g = f;
      f = e;
      e = (d + temp1) & MASK64;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) & MASK64;
      trace.steps.push([a, b, c, d, e, f, g, hh].map(word64Hex));
    }
    const vars = [a, b, c, d, e, f, g, hh];
    for (let i = 0; i < 8; i++) h[i] = (h[i] + vars[i]) & MASK64;
  }

  const digest = new Uint8Array(64);
  h.forEach((word, i) => {
    for (let j = 0; j < 8; j++) digest[i * 8 + j] = Number((word >> BigInt(56 - j * 8)) & 0xffn);
  });
  trace.final = h.map(word64Hex);
  return { digest, trace };
}

export function shaReference(variant: ShaVariant, message: Uint8Array): ReferenceOutput {
  switch (variant) {
    case 'SHA-1':
      return sha1Reference(message);
    case 'SHA-256':
      return sha256Reference(message);
    case 'SHA-512':
      return sha512Reference(message);
  }
}
