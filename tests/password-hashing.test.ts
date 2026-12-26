import { describe, expect, it } from 'vitest';
import { compareSync } from 'bcryptjs';
import { fromHex, toHex, utf8 } from '../src/algorithms/encoding';
import { encodePbkdf2, hashPbkdf2, pbkdf2Sha256 } from '../src/algorithms/pbkdf2';
import { bcryptSaltString, hashBcrypt, verifyBcrypt } from '../src/algorithms/bcrypt';
import { hashScrypt, scryptRaw } from '../src/algorithms/scrypt';
import { ARGON2_PARAMS, hashArgon2id, verifyArgon2id } from '../src/algorithms/argon2';

const SALT = fromHex('000102030405060708090a0b0c0d0e0f');

describe('PBKDF2-HMAC-SHA256', () => {
  it('matches the RFC 7914 section 11 vectors', async () => {
    expect(toHex(await pbkdf2Sha256(utf8('passwd'), utf8('salt'), 1, 64))).toBe(
      '55ac046e56e3089fec1691c22544b605f94185216dde0465e68b9d57c20dacbc49ca9cccf179b645991664b39d77ef317c71b845b1e30bd509112041d3a19783',
    );
    expect(toHex(await pbkdf2Sha256(utf8('Password'), utf8('NaCl'), 80000, 64))).toBe(
      '4ddcd8f60b98be21830cee5ef22701f9641a4418d04c0414aeff08876b34ab56a1d425a1225833549adb841b51c9b3176a272bdebba1d078478f62b397f33c8d',
    );
  });

  it('encodes a PHC string with 600,000 iterations', async () => {
    const { output, hash } = await hashPbkdf2('correct horse', SALT);
    expect(hash).toHaveLength(32);
    expect(output.startsWith('$pbkdf2-sha256$i=600000,l=32$AAECAwQFBgcICQoLDA0ODw$')).toBe(true);
    expect(output).toBe(encodePbkdf2(600000, SALT, hash));
    expect(output).toHaveLength(95);
  });
});

describe('bcrypt', () => {
  it('verifies published OpenBSD / crypt_blowfish vectors', () => {
    expect(verifyBcrypt('U*U', '$2a$05$CCCCCCCCCCCCCCCCCCCCC.E5YPO9kmyuRGyh0XouQYb4YMJKvyOeW')).toBe(true);
    expect(verifyBcrypt('', '$2a$06$DCq7YPn5Rq63x1Lad4cll.TV4S6ytwfsfvkgY8jIucDrjc8deX1s.')).toBe(true);
    expect(verifyBcrypt('U*U*', '$2a$05$CCCCCCCCCCCCCCCCCCCCC.E5YPO9kmyuRGyh0XouQYb4YMJKvyOeW')).toBe(false);
  });

  it('produces a $2b$10$ hash that verifies', () => {
    const { output, hash } = hashBcrypt('hunter2 🦄', SALT);
    expect(output).toMatch(/^\$2b\$10\$[./A-Za-z0-9]{53}$/);
    expect(output.slice(0, 29)).toBe(bcryptSaltString(SALT));
    expect(hash).toHaveLength(23);
    expect(compareSync('hunter2 🦄', output)).toBe(true);
    expect(compareSync('hunter3 🦄', output)).toBe(false);
  });
});

describe('scrypt', () => {
  it('matches the RFC 7914 section 12 vectors', async () => {
    expect(toHex(await scryptRaw(utf8(''), utf8(''), { N: 16, r: 1, p: 1, dkLen: 64 }))).toBe(
      '77d6576238657b203b19ca42c18a0497f16b4844e3074ae8dfdffa3fede21442fcd0069ded0948f8326a753a0fc81f17e8d3e0fb2e0d3628cf35e20c38d18906',
    );
    expect(toHex(await scryptRaw(utf8('password'), utf8('NaCl'), { N: 1024, r: 8, p: 16, dkLen: 64 }))).toBe(
      'fdbabe1c9d3472007856e7190d01e9fe7c6ad7cbc8237830e77376634b3731622eaf30d92e22a3886ff109279d9830dac727afb94a83ee6d8360cbdfa2cc0640',
    );
  });

  it('encodes a PHC string with N=2^14, r=8, p=1', async () => {
    const { output } = await hashScrypt('pässwörd', SALT);
    expect(output).toMatch(/^\$scrypt\$ln=14,r=8,p=1\$AAECAwQFBgcICQoLDA0ODw\$[A-Za-z0-9+/]{43}$/);
    expect(output).toHaveLength(88);
  });
});

describe('Argon2id', () => {
  it('matches the reference implementation test vector', async () => {
    const { output } = await hashArgon2id('password', utf8('somesalt'), {
      memoryKiB: 65536,
      iterations: 2,
      parallelism: 1,
      hashLength: 32,
    });
    expect(output).toBe('$argon2id$v=19$m=65536,t=2,p=1$c29tZXNhbHQ$CTFhFdXPJO1aFaMaO6Mm5c8y7cJHAph8ArZWb2GRPPc');
  });

  it('uses m=19 MiB, t=2, p=1 and verifies', async () => {
    const { output, hash } = await hashArgon2id('🔑 key', SALT);
    expect(output.startsWith(`$argon2id$v=19$m=${ARGON2_PARAMS.memoryKiB},t=2,p=1$AAECAwQFBgcICQoLDA0ODw$`)).toBe(true);
    expect(output).toHaveLength(97);
    expect(hash).toHaveLength(32);
    expect(await verifyArgon2id('🔑 key', output)).toBe(true);
    expect(await verifyArgon2id('🔑 kez', output)).toBe(false);
  });
});
