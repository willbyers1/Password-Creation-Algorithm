import { describe, expect, it } from 'vitest';
import { computeAlgorithm } from '../src/algorithms/compute';
import { utf8 } from '../src/algorithms/encoding';
import { ALGORITHMS, getAlgorithm } from '../src/algorithms/registry';
import { clampPassword, countChars, describeChars, MAX_PASSWORD_CHARS } from '../src/lib/password';

function randomBytes(n: number) {
  return crypto.getRandomValues(new Uint8Array(n));
}

function request(algorithm: (typeof ALGORITHMS)[number]['id'], password: string) {
  const info = getAlgorithm(algorithm);
  return { algorithm, password, salt: randomBytes(info.saltBytes), iv: randomBytes(info.ivBytes) };
}

describe('computeAlgorithm', () => {
  it('SHA-256("abc") is the published digest', async () => {
    const result = await computeAlgorithm(request('sha256', 'abc'));
    expect(result.output).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
    expect(result.trace?.steps).toHaveLength(64);
    expect(result.checks[0]).toMatch(/Web Crypto/);
  });

  it('MD5("abc") is the published digest', async () => {
    const result = await computeAlgorithm(request('md5', 'abc'));
    expect(result.output).toBe('900150983cd24fb0d6963f7d28e17f72');
  });

  const passwords = ['a', 'Tr0ub4dor&3', '🔐 emoji ✓', '😀'.repeat(MAX_PASSWORD_CHARS)];
  for (const info of ALGORITHMS) {
    it(`${info.name}: output length matches the registry for unicode and max-length input`, async () => {
      for (const pw of passwords) {
        const result = await computeAlgorithm(request(info.id, pw));
        expect(result.output).toHaveLength(info.outputLength(utf8(pw).length));
        expect(result.computeMs).toBeGreaterThanOrEqual(0);
        expect(result.rawBytes.length).toBeGreaterThan(0);
        if (info.realTrace) expect(result.trace).toBeDefined();
      }
    });
  }

  it('salted algorithms differ on every run, unsalted ones do not', async () => {
    const a = await computeAlgorithm(request('pbkdf2', 'same'));
    const b = await computeAlgorithm(request('pbkdf2', 'same'));
    expect(a.output).not.toBe(b.output);
    const c = await computeAlgorithm(request('sha1', 'same'));
    const d = await computeAlgorithm(request('sha1', 'same'));
    expect(c.output).toBe(d.output);
  });

  it('notes bcrypt truncation beyond 72 bytes', async () => {
    const result = await computeAlgorithm(request('bcrypt', 'x'.repeat(80)));
    expect(result.checks.join(' ')).toMatch(/72 bytes/);
  });

  it('rejects a salt of the wrong size', async () => {
    await expect(
      computeAlgorithm({ algorithm: 'scrypt', password: 'x', salt: new Uint8Array(3), iv: new Uint8Array(0) }),
    ).rejects.toThrow(/16-byte salt/);
  });
});

describe('password helpers', () => {
  it('counts and clamps by code point, never splitting an emoji', () => {
    expect(countChars('😀a')).toBe(2);
    const clamped = clampPassword('😀'.repeat(200));
    expect(countChars(clamped)).toBe(128);
    expect(clamped).toBe('😀'.repeat(128));
    expect(clampPassword('abc')).toBe('abc');
  });

  it('describes UTF-8 bytes per character', () => {
    const chars = describeChars('a é😀');
    expect(chars.map((c) => c.bytes.length)).toEqual([1, 1, 2, 4]);
    expect(chars[1].display).toBe('␠');
    expect(chars[3].bytes).toEqual([0xf0, 0x9f, 0x98, 0x80]);
  });
});
