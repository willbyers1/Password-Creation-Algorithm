/** Byte/string encoding helpers shared by the algorithms, the worker and the UI. */

const encoder = new TextEncoder();

/** UTF-8 encode a string. */
export function utf8(text: string): Uint8Array {
  return encoder.encode(text);
}

export function toHex(bytes: ArrayLike<number>): string {
  let out = '';
  for (let i = 0; i < bytes.length; i++) out += (bytes[i] & 0xff).toString(16).padStart(2, '0');
  return out;
}

export function fromHex(hex: string): Uint8Array {
  const clean = hex.replace(/\s+/g, '');
  if (clean.length % 2 !== 0 || /[^0-9a-f]/i.test(clean)) throw new Error('Invalid hex string');
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  return out;
}

/** Standard Base64 (RFC 4648) with padding. */
export function toBase64(bytes: ArrayLike<number>): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i] & 0xff);
  return btoa(binary);
}

/** Standard Base64 without `=` padding, as used by PHC strings. */
export function toBase64NoPad(bytes: ArrayLike<number>): string {
  return toBase64(bytes).replace(/=+$/, '');
}

export function fromBase64(b64: string): Uint8Array {
  const padded = b64 + '='.repeat((4 - (b64.length % 4)) % 4);
  const binary = atob(padded);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
  return out;
}

/** Length of padded Base64 for `n` bytes. */
export function base64Length(n: number): number {
  return 4 * Math.ceil(n / 3);
}

/** Length of unpadded Base64 for `n` bytes. */
export function base64NoPadLength(n: number): number {
  return Math.ceil((n * 4) / 3);
}

export function concatBytes(...parts: Uint8Array[]): Uint8Array {
  const total = parts.reduce((sum, p) => sum + p.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const p of parts) {
    out.set(p, offset);
    offset += p.length;
  }
  return out;
}

export function bytesEqual(a: ArrayLike<number>, b: ArrayLike<number>): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

/** 32-bit unsigned word to 8 hex chars. */
export function word32Hex(w: number): string {
  return (w >>> 0).toString(16).padStart(8, '0');
}

/** 64-bit unsigned BigInt word to 16 hex chars. */
export function word64Hex(w: bigint): string {
  return w.toString(16).padStart(16, '0');
}

/**
 * Returns a copy of `bytes` backed by its own plain ArrayBuffer, which is what Web Crypto
 * expects for BufferSource arguments (and avoids passing views into shared/oversized buffers).
 */
export function buf(bytes: Uint8Array): Uint8Array {
  const out = new Uint8Array(new ArrayBuffer(bytes.length));
  out.set(bytes);
  return out;
}
