/**
 * AES-256-GCM demo: the password text is encrypted with a key derived from that same
 * password (PBKDF2-HMAC-SHA256 + random salt). Output: Base64(salt || IV || ciphertext || tag).
 */
import { buf, concatBytes, fromBase64, toBase64, utf8 } from './encoding';
import { AES_IV_BYTES, AES_KDF_ITERATIONS, AES_SALT_BYTES } from './params';

export { AES_IV_BYTES, AES_KDF_ITERATIONS, AES_SALT_BYTES, AES_TAG_BYTES } from './params';

export async function deriveAesKey(
  password: string,
  salt: Uint8Array,
  iterations = AES_KDF_ITERATIONS,
): Promise<CryptoKey> {
  const base = await crypto.subtle.importKey('raw', buf(utf8(password)), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt: buf(salt), iterations },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

export async function aesGcmEncrypt(key: CryptoKey, iv: Uint8Array, plaintext: Uint8Array): Promise<Uint8Array> {
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv: buf(iv), tagLength: 128 }, key, buf(plaintext));
  return new Uint8Array(ct);
}

export async function aesGcmDecrypt(key: CryptoKey, iv: Uint8Array, ciphertextAndTag: Uint8Array): Promise<Uint8Array> {
  const pt = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: buf(iv), tagLength: 128 },
    key,
    buf(ciphertextAndTag),
  );
  return new Uint8Array(pt);
}

export interface AesEncryption {
  output: string;
  /** ciphertext || tag */
  ciphertext: Uint8Array;
  key: CryptoKey;
}

export async function encryptWithPassword(
  password: string,
  salt: Uint8Array,
  iv: Uint8Array,
  iterations = AES_KDF_ITERATIONS,
): Promise<AesEncryption> {
  if (salt.length !== AES_SALT_BYTES) throw new Error('AES demo needs a 16-byte salt');
  if (iv.length !== AES_IV_BYTES) throw new Error('AES-GCM needs a 12-byte IV');
  const key = await deriveAesKey(password, salt, iterations);
  const ciphertext = await aesGcmEncrypt(key, iv, utf8(password));
  return { output: toBase64(concatBytes(salt, iv, ciphertext)), ciphertext, key };
}

/** Full decryption from the Base64 payload, re-deriving the key from the password. */
export async function decryptWithPassword(
  password: string,
  payload: string,
  iterations = AES_KDF_ITERATIONS,
): Promise<string> {
  const bytes = fromBase64(payload);
  const salt = bytes.slice(0, AES_SALT_BYTES);
  const iv = bytes.slice(AES_SALT_BYTES, AES_SALT_BYTES + AES_IV_BYTES);
  const ct = bytes.slice(AES_SALT_BYTES + AES_IV_BYTES);
  const key = await deriveAesKey(password, salt, iterations);
  return new TextDecoder().decode(await aesGcmDecrypt(key, iv, ct));
}
