/**
 * Single entry point that runs the REAL algorithm for a request. Used by the Web Worker
 * (and directly by the tests). Salt and IV are supplied by the caller so the UI can show
 * them during the "Preparing" phase before the (possibly slow) computation has finished.
 */
import { md5 as md5Wasm } from 'hash-wasm';
import { aesGcmDecrypt, encryptWithPassword } from './aes';
import { hashArgon2id } from './argon2';
import { hashBcrypt } from './bcrypt';
import { bytesEqual, toHex, utf8 } from './encoding';
import { md5 } from './md5';
import { hashPbkdf2 } from './pbkdf2';
import { getAlgorithm, type AlgorithmId } from './registry';
import { hashScrypt } from './scrypt';
import { shaReference, webCryptoDigest, type ShaVariant } from './sha';
import type { CompressionTrace } from './trace';

export interface ComputeRequest {
  algorithm: AlgorithmId;
  password: string;
  salt: Uint8Array;
  iv: Uint8Array;
}

export interface AlgorithmResult {
  algorithm: AlgorithmId;
  /** The final, genuine output string shown to the user. */
  output: string;
  /** Raw bytes behind the output (digest, derived key, bcrypt hash, or ciphertext‖tag). */
  rawBytes: Uint8Array;
  /** Wall-clock time of the real computation in milliseconds. */
  computeMs: number;
  /** Per-round working variables for MD5 / SHA-1 / SHA-256 / SHA-512. */
  trace?: CompressionTrace;
  /** Human-readable verification notes, e.g. "Reference implementation matches Web Crypto". */
  checks: string[];
}

const SHA_VARIANTS: Partial<Record<AlgorithmId, ShaVariant>> = {
  sha1: 'SHA-1',
  sha256: 'SHA-256',
  sha512: 'SHA-512',
};

export class ReferenceMismatchError extends Error {
  constructor(algorithm: string) {
    super(`${algorithm} reference implementation disagreed with the library result`);
    this.name = 'ReferenceMismatchError';
  }
}

export async function computeAlgorithm(request: ComputeRequest): Promise<AlgorithmResult> {
  const { algorithm, password, salt, iv } = request;
  const info = getAlgorithm(algorithm);
  if (info.saltBytes && salt.length !== info.saltBytes) {
    throw new Error(`${info.name} expects a ${info.saltBytes}-byte salt`);
  }
  const bytes = utf8(password);
  const now = () => performance.now();

  switch (algorithm) {
    case 'md5': {
      const t0 = now();
      const { digest, trace } = md5(bytes, true);
      const computeMs = now() - t0;
      const libraryHex = await md5Wasm(bytes);
      if (libraryHex !== toHex(digest)) throw new ReferenceMismatchError('MD5');
      return {
        algorithm,
        output: toHex(digest),
        rawBytes: digest,
        computeMs,
        trace,
        checks: ['Built-in MD5 matches the independent hash-wasm MD5'],
      };
    }
    case 'sha1':
    case 'sha256':
    case 'sha512': {
      const variant = SHA_VARIANTS[algorithm] as ShaVariant;
      const t0 = now();
      const digest = await webCryptoDigest(variant, bytes);
      const computeMs = now() - t0;
      const reference = shaReference(variant, bytes);
      if (!bytesEqual(reference.digest, digest)) throw new ReferenceMismatchError(variant);
      return {
        algorithm,
        output: toHex(digest),
        rawBytes: digest,
        computeMs,
        trace: reference.trace,
        checks: [`Reference implementation matches the Web Crypto API ${variant} digest`],
      };
    }
    case 'pbkdf2': {
      const t0 = now();
      const { output, hash } = await hashPbkdf2(password, salt);
      return { algorithm, output, rawBytes: hash, computeMs: now() - t0, checks: [] };
    }
    case 'bcrypt': {
      const t0 = now();
      const { output, hash } = hashBcrypt(password, salt);
      const checks = bytes.length > 72 ? ['bcrypt only used the first 72 bytes of this input'] : [];
      return { algorithm, output, rawBytes: hash, computeMs: now() - t0, checks };
    }
    case 'scrypt': {
      const t0 = now();
      const { output, hash } = await hashScrypt(password, salt);
      return { algorithm, output, rawBytes: hash, computeMs: now() - t0, checks: [] };
    }
    case 'argon2id': {
      const t0 = now();
      const { output, hash } = await hashArgon2id(password, salt);
      return { algorithm, output, rawBytes: hash, computeMs: now() - t0, checks: [] };
    }
    case 'aes-gcm': {
      const t0 = now();
      const enc = await encryptWithPassword(password, salt, iv);
      const computeMs = now() - t0;
      const roundTrip = await aesGcmDecrypt(enc.key, iv, enc.ciphertext);
      if (!bytesEqual(roundTrip, bytes)) throw new Error('AES-GCM round-trip decryption failed');
      return {
        algorithm,
        output: enc.output,
        rawBytes: enc.ciphertext,
        computeMs,
        checks: ['Decrypting the output with the same key gives back the original password'],
      };
    }
  }
}
