/** Metadata for every algorithm the app offers. Pure data: safe to import from UI, worker and tests. */
import { base64Length, base64NoPadLength } from './encoding';
import {
  AES_IV_BYTES,
  AES_KDF_ITERATIONS,
  AES_SALT_BYTES,
  AES_TAG_BYTES,
  ARGON2_PARAMS,
  ARGON2_SALT_BYTES,
  BCRYPT_COST,
  BCRYPT_OUTPUT_LENGTH,
  BCRYPT_SALT_BYTES,
  PBKDF2_ITERATIONS,
  PBKDF2_KEY_BYTES,
  PBKDF2_SALT_BYTES,
  SCRYPT_PARAMS,
  SCRYPT_SALT_BYTES,
  scryptMemoryBytes,
} from './params';

export type AlgorithmId =
  | 'md5'
  | 'sha1'
  | 'sha256'
  | 'sha512'
  | 'pbkdf2'
  | 'bcrypt'
  | 'scrypt'
  | 'argon2id'
  | 'aes-gcm';

export type AlgorithmGroup = 'hash' | 'password' | 'encryption';
export type SecurityTone = 'danger' | 'warning' | 'success' | 'info';
export type MixingKind = 'compression' | 'pbkdf2' | 'bcrypt' | 'scrypt' | 'argon2' | 'aes';
export type OutputEncoding = 'hex' | 'bcrypt' | 'phc' | 'base64';

export interface AlgorithmParam {
  label: string;
  value: string;
}

export interface AlgorithmInfo {
  id: AlgorithmId;
  name: string;
  group: AlgorithmGroup;
  typeBadge: string;
  security: { label: string; tone: SecurityTone };
  description: string;
  outputSize: string;
  encoding: OutputEncoding;
  encodingLabel: string;
  /** Random salt length in bytes (0 = unsalted, deterministic). */
  saltBytes: number;
  /** Random IV length in bytes (encryption only). */
  ivBytes: number;
  params: AlgorithmParam[];
  mixing: MixingKind;
  /** Block size in bytes for Merkle-Damgard hashes (used by the padding visualization). */
  blockBytes?: 64 | 128;
  /** True when the animated intermediate state is recorded from a real reference implementation. */
  realTrace: boolean;
  /** Exact output length in characters for a password of `byteLength` UTF-8 bytes. */
  outputLength: (byteLength: number) => number;
}

const fmt = (n: number) => n.toLocaleString('en-US');

const phcLength = (prefix: string, saltBytes: number, hashBytes: number) =>
  prefix.length + base64NoPadLength(saltBytes) + 1 + base64NoPadLength(hashBytes);

export const ALGORITHMS: readonly AlgorithmInfo[] = [
  {
    id: 'md5',
    name: 'MD5',
    group: 'hash',
    typeBadge: 'Hash',
    security: { label: 'Broken for passwords', tone: 'danger' },
    description: 'Legacy 1992 hash. Collisions are trivial and GPUs test billions of guesses per second.',
    outputSize: '128 bits · 32 hex chars',
    encoding: 'hex',
    encodingLabel: 'Hexadecimal',
    saltBytes: 0,
    ivBytes: 0,
    params: [
      { label: 'Block size', value: '512 bits' },
      { label: 'Rounds', value: '64 per block' },
      { label: 'Salt', value: 'none' },
    ],
    mixing: 'compression',
    blockBytes: 64,
    realTrace: true,
    outputLength: () => 32,
  },
  {
    id: 'sha1',
    name: 'SHA-1',
    group: 'hash',
    typeBadge: 'Hash',
    security: { label: 'Broken for passwords', tone: 'danger' },
    description: 'Legacy 160-bit hash. Practical collisions were demonstrated in 2017.',
    outputSize: '160 bits · 40 hex chars',
    encoding: 'hex',
    encodingLabel: 'Hexadecimal',
    saltBytes: 0,
    ivBytes: 0,
    params: [
      { label: 'Block size', value: '512 bits' },
      { label: 'Rounds', value: '80 per block' },
      { label: 'Salt', value: 'none' },
    ],
    mixing: 'compression',
    blockBytes: 64,
    realTrace: true,
    outputLength: () => 40,
  },
  {
    id: 'sha256',
    name: 'SHA-256',
    group: 'hash',
    typeBadge: 'Hash',
    security: { label: 'Fast hash - not ideal for passwords', tone: 'warning' },
    description: 'Modern SHA-2 hash. Great for file integrity, but far too fast to slow down guessing.',
    outputSize: '256 bits · 64 hex chars',
    encoding: 'hex',
    encodingLabel: 'Hexadecimal',
    saltBytes: 0,
    ivBytes: 0,
    params: [
      { label: 'Block size', value: '512 bits' },
      { label: 'Rounds', value: '64 per block' },
      { label: 'Salt', value: 'none' },
    ],
    mixing: 'compression',
    blockBytes: 64,
    realTrace: true,
    outputLength: () => 64,
  },
  {
    id: 'sha512',
    name: 'SHA-512',
    group: 'hash',
    typeBadge: 'Hash',
    security: { label: 'Fast hash - not ideal for passwords', tone: 'warning' },
    description: 'SHA-2 with 64-bit words and 80 rounds. Bigger output, still fast and unsalted.',
    outputSize: '512 bits · 128 hex chars',
    encoding: 'hex',
    encodingLabel: 'Hexadecimal',
    saltBytes: 0,
    ivBytes: 0,
    params: [
      { label: 'Block size', value: '1024 bits' },
      { label: 'Rounds', value: '80 per block' },
      { label: 'Salt', value: 'none' },
    ],
    mixing: 'compression',
    blockBytes: 128,
    realTrace: true,
    outputLength: () => 128,
  },
  {
    id: 'pbkdf2',
    name: 'PBKDF2-HMAC-SHA256',
    group: 'password',
    typeBadge: 'Password hash',
    security: { label: 'Recommended for password storage', tone: 'success' },
    description: `Chains HMAC-SHA256 ${fmt(PBKDF2_ITERATIONS)} times over a random salt so every guess is expensive.`,
    outputSize: '256-bit key · 95-char PHC string',
    encoding: 'phc',
    encodingLabel: 'PHC string (Base64, no padding)',
    saltBytes: PBKDF2_SALT_BYTES,
    ivBytes: 0,
    params: [
      { label: 'Iterations', value: fmt(PBKDF2_ITERATIONS) },
      { label: 'PRF', value: 'HMAC-SHA256' },
      { label: 'Salt', value: `${PBKDF2_SALT_BYTES} bytes` },
      { label: 'Key length', value: `${PBKDF2_KEY_BYTES} bytes` },
    ],
    mixing: 'pbkdf2',
    realTrace: false,
    outputLength: () =>
      phcLength(`$pbkdf2-sha256$i=${PBKDF2_ITERATIONS},l=${PBKDF2_KEY_BYTES}$`, PBKDF2_SALT_BYTES, PBKDF2_KEY_BYTES),
  },
  {
    id: 'bcrypt',
    name: 'bcrypt',
    group: 'password',
    typeBadge: 'Password hash',
    security: { label: 'Recommended for password storage', tone: 'success' },
    description: `Blowfish-based with a tunable cost: 2^${BCRYPT_COST} rounds of deliberately expensive key setup.`,
    outputSize: '184-bit hash · 60 chars',
    encoding: 'bcrypt',
    encodingLabel: 'Modular Crypt Format ($2b$, bcrypt Base64)',
    saltBytes: BCRYPT_SALT_BYTES,
    ivBytes: 0,
    params: [
      { label: 'Cost', value: `${BCRYPT_COST} → 2^${BCRYPT_COST} = ${fmt(2 ** BCRYPT_COST)} rounds` },
      { label: 'Salt', value: `${BCRYPT_SALT_BYTES} bytes` },
      { label: 'Input limit', value: '72 bytes' },
    ],
    mixing: 'bcrypt',
    realTrace: false,
    outputLength: () => BCRYPT_OUTPUT_LENGTH,
  },
  {
    id: 'scrypt',
    name: 'scrypt',
    group: 'password',
    typeBadge: 'Password hash',
    security: { label: 'Recommended for password storage', tone: 'success' },
    description: `Memory-hard: each guess needs ${scryptMemoryBytes() / 1024 / 1024} MiB of RAM, which hurts GPU and ASIC attackers.`,
    outputSize: '256-bit key · 88-char PHC string',
    encoding: 'phc',
    encodingLabel: 'PHC string (Base64, no padding)',
    saltBytes: SCRYPT_SALT_BYTES,
    ivBytes: 0,
    params: [
      { label: 'N (cost)', value: fmt(SCRYPT_PARAMS.N) },
      { label: 'r (block size)', value: String(SCRYPT_PARAMS.r) },
      { label: 'p (parallelism)', value: String(SCRYPT_PARAMS.p) },
      { label: 'Memory', value: `${scryptMemoryBytes() / 1024 / 1024} MiB` },
    ],
    mixing: 'scrypt',
    realTrace: false,
    outputLength: () =>
      phcLength(
        `$scrypt$ln=${Math.log2(SCRYPT_PARAMS.N)},r=${SCRYPT_PARAMS.r},p=${SCRYPT_PARAMS.p}$`,
        SCRYPT_SALT_BYTES,
        SCRYPT_PARAMS.dkLen,
      ),
  },
  {
    id: 'argon2id',
    name: 'Argon2id',
    group: 'password',
    typeBadge: 'Password hash',
    security: { label: 'Recommended for password storage', tone: 'success' },
    description: 'Password Hashing Competition winner. Memory-hard and resistant to side-channel attacks.',
    outputSize: '256-bit hash · 97-char encoded string',
    encoding: 'phc',
    encodingLabel: 'PHC string ($argon2id$, Base64, no padding)',
    saltBytes: ARGON2_SALT_BYTES,
    ivBytes: 0,
    params: [
      { label: 'Memory (m)', value: `${ARGON2_PARAMS.memoryKiB / 1024} MiB` },
      { label: 'Passes (t)', value: String(ARGON2_PARAMS.iterations) },
      { label: 'Lanes (p)', value: String(ARGON2_PARAMS.parallelism) },
      { label: 'Salt', value: `${ARGON2_SALT_BYTES} bytes` },
    ],
    mixing: 'argon2',
    realTrace: false,
    outputLength: () =>
      phcLength(
        `$argon2id$v=19$m=${ARGON2_PARAMS.memoryKiB},t=${ARGON2_PARAMS.iterations},p=${ARGON2_PARAMS.parallelism}$`,
        ARGON2_SALT_BYTES,
        ARGON2_PARAMS.hashLength,
      ),
  },
  {
    id: 'aes-gcm',
    name: 'AES-256-GCM',
    group: 'encryption',
    typeBadge: 'Encryption',
    security: { label: 'Reversible encryption', tone: 'info' },
    description: 'Encrypts the password with a key derived from itself. Anyone holding the key can decrypt it.',
    outputSize: 'salt + IV + ciphertext + 128-bit tag · Base64',
    encoding: 'base64',
    encodingLabel: 'Base64 (salt ‖ IV ‖ ciphertext ‖ tag)',
    saltBytes: AES_SALT_BYTES,
    ivBytes: AES_IV_BYTES,
    params: [
      { label: 'Key derivation', value: `PBKDF2-SHA256 × ${fmt(AES_KDF_ITERATIONS)}` },
      { label: 'Key', value: '256 bits' },
      { label: 'IV', value: `${AES_IV_BYTES * 8} bits` },
      { label: 'Auth tag', value: `${AES_TAG_BYTES * 8} bits` },
    ],
    mixing: 'aes',
    realTrace: false,
    outputLength: (byteLength) => base64Length(AES_SALT_BYTES + AES_IV_BYTES + byteLength + AES_TAG_BYTES),
  },
];

export const ALGORITHM_GROUPS: { id: AlgorithmGroup; title: string; subtitle: string }[] = [
  { id: 'hash', title: 'Hash functions', subtitle: 'Fast, one-way, unsalted' },
  { id: 'password', title: 'Password hashing', subtitle: 'Slow, salted, built for storing passwords' },
  { id: 'encryption', title: 'Encryption', subtitle: 'Reversible with the key' },
];

const BY_ID = new Map(ALGORITHMS.map((a) => [a.id, a]));

export function getAlgorithm(id: AlgorithmId): AlgorithmInfo {
  const info = BY_ID.get(id);
  if (!info) throw new Error(`Unknown algorithm: ${id}`);
  return info;
}

export function isAlgorithmId(value: string): value is AlgorithmId {
  return BY_ID.has(value as AlgorithmId);
}
