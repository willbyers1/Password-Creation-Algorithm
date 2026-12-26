/** PBKDF2-HMAC-SHA256 via the Web Crypto API, encoded as a PHC string. */
import { buf, toBase64NoPad, utf8 } from './encoding';
import { PBKDF2_ITERATIONS, PBKDF2_KEY_BYTES } from './params';

export { PBKDF2_ITERATIONS, PBKDF2_KEY_BYTES, PBKDF2_SALT_BYTES } from './params';

export async function pbkdf2Sha256(
  password: Uint8Array,
  salt: Uint8Array,
  iterations: number,
  lengthBytes: number,
): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey('raw', buf(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: buf(salt), iterations },
    key,
    lengthBytes * 8,
  );
  return new Uint8Array(bits);
}

/** `$pbkdf2-sha256$i=<iterations>,l=<keylen>$<salt>$<hash>` with unpadded standard Base64. */
export function encodePbkdf2(iterations: number, salt: Uint8Array, hash: Uint8Array): string {
  return `$pbkdf2-sha256$i=${iterations},l=${hash.length}$${toBase64NoPad(salt)}$${toBase64NoPad(hash)}`;
}

export async function hashPbkdf2(
  password: string,
  salt: Uint8Array,
  iterations = PBKDF2_ITERATIONS,
): Promise<{ output: string; hash: Uint8Array }> {
  const hash = await pbkdf2Sha256(utf8(password), salt, iterations, PBKDF2_KEY_BYTES);
  return { output: encodePbkdf2(iterations, salt, hash), hash };
}
