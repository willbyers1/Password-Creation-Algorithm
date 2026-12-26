/** bcrypt via bcryptjs, producing the standard `$2b$` Modular Crypt Format string. */
import { compareSync, decodeBase64, encodeBase64, hashSync } from 'bcryptjs';
import { BCRYPT_COST, BCRYPT_SALT_BYTES } from './params';

export { BCRYPT_COST, BCRYPT_MAX_INPUT_BYTES, BCRYPT_OUTPUT_LENGTH, BCRYPT_SALT_BYTES } from './params';

export function bcryptSaltString(salt: Uint8Array, cost = BCRYPT_COST): string {
  if (salt.length !== BCRYPT_SALT_BYTES) throw new Error('bcrypt needs a 16-byte salt');
  return `$2b$${String(cost).padStart(2, '0')}$${encodeBase64(Array.from(salt), BCRYPT_SALT_BYTES)}`;
}

export function hashBcrypt(
  password: string,
  salt: Uint8Array,
  cost = BCRYPT_COST,
): { output: string; hash: Uint8Array } {
  const output = hashSync(password, bcryptSaltString(salt, cost));
  // Last 31 characters encode the 23-byte (184-bit) hash.
  const hash = Uint8Array.from(decodeBase64(output.slice(29), 23));
  return { output, hash };
}

export function verifyBcrypt(password: string, encoded: string): boolean {
  return compareSync(password, encoded);
}
