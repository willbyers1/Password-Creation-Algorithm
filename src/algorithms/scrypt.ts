/** scrypt (RFC 7914) via scrypt-js, encoded as a PHC string. */
import { scrypt as scryptJs } from 'scrypt-js';
import { toBase64NoPad, utf8 } from './encoding';
import { SCRYPT_PARAMS, type ScryptParams } from './params';

export { SCRYPT_PARAMS, SCRYPT_SALT_BYTES, scryptMemoryBytes, type ScryptParams } from './params';

export async function scryptRaw(
  password: Uint8Array,
  salt: Uint8Array,
  params: ScryptParams = SCRYPT_PARAMS,
): Promise<Uint8Array> {
  return scryptJs(password, salt, params.N, params.r, params.p, params.dkLen);
}

/** `$scrypt$ln=<log2 N>,r=<r>,p=<p>$<salt>$<hash>` with unpadded standard Base64. */
export function encodeScrypt(params: ScryptParams, salt: Uint8Array, hash: Uint8Array): string {
  const ln = Math.log2(params.N);
  return `$scrypt$ln=${ln},r=${params.r},p=${params.p}$${toBase64NoPad(salt)}$${toBase64NoPad(hash)}`;
}

export async function hashScrypt(
  password: string,
  salt: Uint8Array,
  params: ScryptParams = SCRYPT_PARAMS,
): Promise<{ output: string; hash: Uint8Array }> {
  const hash = await scryptRaw(utf8(password), salt, params);
  return { output: encodeScrypt(params, salt, hash), hash };
}
