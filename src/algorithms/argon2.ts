/** Argon2id via hash-wasm (WebAssembly), producing the standard `$argon2id$` encoded string. */
import { argon2id, argon2Verify } from 'hash-wasm';
import { fromBase64, utf8 } from './encoding';
import { ARGON2_PARAMS, type Argon2Params } from './params';

export { ARGON2_PARAMS, ARGON2_SALT_BYTES, type Argon2Params } from './params';

export async function hashArgon2id(
  password: string,
  salt: Uint8Array,
  params: Argon2Params = ARGON2_PARAMS,
): Promise<{ output: string; hash: Uint8Array }> {
  const output = await argon2id({
    password: utf8(password),
    salt,
    parallelism: params.parallelism,
    iterations: params.iterations,
    memorySize: params.memoryKiB,
    hashLength: params.hashLength,
    outputType: 'encoded',
  });
  const hashPart = output.slice(output.lastIndexOf('$') + 1);
  return { output, hash: fromBase64(hashPart) };
}

export async function verifyArgon2id(password: string, encoded: string): Promise<boolean> {
  return argon2Verify({ password: utf8(password), hash: encoded });
}
