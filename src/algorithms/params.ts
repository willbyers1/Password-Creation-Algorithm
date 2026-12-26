/**
 * Algorithm parameters, kept free of library imports so the UI bundle can use them without
 * pulling bcryptjs / scrypt-js / hash-wasm onto the main thread (those live in the worker).
 */

export const PBKDF2_ITERATIONS = 600_000;
export const PBKDF2_KEY_BYTES = 32;
export const PBKDF2_SALT_BYTES = 16;

export const BCRYPT_COST = 10;
export const BCRYPT_SALT_BYTES = 16;
/** bcrypt only uses the first 72 bytes of its input. */
export const BCRYPT_MAX_INPUT_BYTES = 72;
export const BCRYPT_OUTPUT_LENGTH = 60;

export interface ScryptParams {
  N: number;
  r: number;
  p: number;
  dkLen: number;
}
export const SCRYPT_PARAMS: ScryptParams = { N: 16384, r: 8, p: 1, dkLen: 32 };
export const SCRYPT_SALT_BYTES = 16;
/** Memory used by ROMix: N blocks of 128 * r bytes. */
export function scryptMemoryBytes(params: ScryptParams = SCRYPT_PARAMS): number {
  return 128 * params.r * params.N;
}

export interface Argon2Params {
  /** Memory in KiB. */
  memoryKiB: number;
  iterations: number;
  parallelism: number;
  hashLength: number;
}
/** OWASP's minimum recommendation: m = 19 MiB, t = 2, p = 1. */
export const ARGON2_PARAMS: Argon2Params = { memoryKiB: 19 * 1024, iterations: 2, parallelism: 1, hashLength: 32 };
export const ARGON2_SALT_BYTES = 16;

export const AES_KDF_ITERATIONS = 600_000;
export const AES_SALT_BYTES = 16;
export const AES_IV_BYTES = 12;
export const AES_TAG_BYTES = 16;
