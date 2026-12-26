import { describe, expect, it } from 'vitest';
import { md5 } from '../src/algorithms/md5';
import { sha1Reference, sha256Reference, sha512Reference, webCryptoDigest } from '../src/algorithms/sha';
import { toHex, utf8 } from '../src/algorithms/encoding';
import { freshWords, padMessage, paddingSegment, type CompressionTrace } from '../src/algorithms/trace';

const hex = (s: string) => toHex(md5(utf8(s)).digest);

describe('MD5 (RFC 1321 test suite)', () => {
  const vectors: [string, string][] = [
    ['', 'd41d8cd98f00b204e9800998ecf8427e'],
    ['a', '0cc175b9c0f1b6a831c399e269772661'],
    ['abc', '900150983cd24fb0d6963f7d28e17f72'],
    ['message digest', 'f96b697d7cb7938d525a2f31aaf161d0'],
    ['abcdefghijklmnopqrstuvwxyz', 'c3fcd3d76192e4007dfb496cca67e13b'],
    ['ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789', 'd174ab98d277d9f5a5611c2c9f419d9f'],
    [
      '12345678901234567890123456789012345678901234567890123456789012345678901234567890',
      '57edf4a22be3c955ac49da2e2107b67a',
    ],
    ['The quick brown fox jumps over the lazy dog', '9e107d9d372bb6826bd81d3542a419d6'],
  ];
  it.each(vectors)('md5(%j)', (input, expected) => {
    expect(hex(input)).toBe(expected);
  });

  it('records 64 steps per block and the final chaining value', () => {
    const { digest, trace } = md5(utf8('abc'), true);
    expect(trace).toBeDefined();
    expect(trace!.blocks).toBe(1);
    expect(trace!.steps).toHaveLength(64);
    expect(trace!.roundFunctions.slice(0, 1)).toEqual(['F']);
    expect(trace!.roundFunctions[63]).toBe('I');
    // final words are little-endian encodings of the digest
    const le = trace!.final
      .map((w) => w.match(/../g)!.reverse().join(''))
      .join('');
    expect(le).toBe(toHex(digest));
  });
});

describe('SHA-1', () => {
  it('matches FIPS 180 vectors', () => {
    expect(toHex(sha1Reference(utf8('abc')).digest)).toBe('a9993e364706816aba3e25717850c26c9cd0d89d');
    expect(toHex(sha1Reference(utf8('')).digest)).toBe('da39a3ee5e6b4b0d3255bfef95601890afd80709');
    expect(toHex(sha1Reference(utf8('abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq')).digest)).toBe(
      '84983e441c3bd26ebaae4aa1f95129e5e54670f1',
    );
  });
});

describe('SHA-256', () => {
  it('matches FIPS 180 vectors', () => {
    expect(toHex(sha256Reference(utf8('abc')).digest)).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    );
    expect(toHex(sha256Reference(utf8('')).digest)).toBe(
      'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
    );
    expect(toHex(sha256Reference(utf8('abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq')).digest)).toBe(
      '248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1',
    );
  });

  it('traces 64 rounds per block with real working variables', () => {
    const { trace } = sha256Reference(utf8('abc'));
    expect(trace.steps).toHaveLength(64);
    expect(trace.initial[0][0]).toBe('6a09e667'); // H0 = frac(sqrt(2))
    expect(trace.final.join('')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  });
});

describe('SHA-512', () => {
  it('matches FIPS 180 vectors', () => {
    expect(toHex(sha512Reference(utf8('abc')).digest)).toBe(
      'ddaf35a193617abacc417349ae20413112e6fa4e89a97ea20a9eeee64b55d39a2192992a274fc1a836ba3c23a3feebbd454d4423643ce80e2a9ac94fa54ca49f',
    );
    expect(toHex(sha512Reference(utf8('')).digest)).toBe(
      'cf83e1357eefb8bdf1542850d66d8007d620e4050b5715dc83f4a921d36ce9ce47d0d13c5d85f2b0ff8318d2877eec2f63b931bd47417a81a538327af927da3e',
    );
  });
});

describe('reference implementations agree with Web Crypto on awkward inputs', () => {
  const inputs = [
    '',
    'p@ssw0rd',
    'ünïcödé – ✓',
    '🔐🦄👩‍💻',
    'a'.repeat(55), // padding fits in one block
    'a'.repeat(56), // padding needs a second block
    'a'.repeat(64),
    'a'.repeat(111), // SHA-512 boundary
    'a'.repeat(112),
    '😀'.repeat(128), // max length, 512 bytes
  ];
  it.each(inputs)('input %#', async (input) => {
    const bytes = utf8(input);
    expect(toHex(sha1Reference(bytes).digest)).toBe(toHex(await webCryptoDigest('SHA-1', bytes)));
    expect(toHex(sha256Reference(bytes).digest)).toBe(toHex(await webCryptoDigest('SHA-256', bytes)));
    expect(toHex(sha512Reference(bytes).digest)).toBe(toHex(await webCryptoDigest('SHA-512', bytes)));
  });
});

describe('fresh-word detection on real traces', () => {
  const freshIndexes = (trace: CompressionTrace) =>
    trace.steps.map((words, i) => {
      const previous = i % trace.roundsPerBlock === 0 ? trace.initial[i / trace.roundsPerBlock] : trace.steps[i - 1];
      return freshWords(previous, words)
        .map((f, j) => (f ? j : -1))
        .filter((j) => j >= 0)
        .join(',');
    });

  it('SHA-256 computes exactly a and e in every round', () => {
    expect(new Set(freshIndexes(sha256Reference(utf8('abc')).trace))).toEqual(new Set(['0,4']));
  });

  it('MD5 computes exactly B in every step', () => {
    expect(new Set(freshIndexes(md5(utf8('abc'), true).trace!))).toEqual(new Set(['1']));
  });
});

describe('Merkle-Damgard padding', () => {
  it('pads "abc" into one 512-bit block with a big-endian 24-bit length', () => {
    const layout = padMessage(utf8('abc'), 64, 8, false);
    expect(layout.blocks).toBe(1);
    expect(layout.padded[3]).toBe(0x80);
    expect(layout.padded[63]).toBe(24);
    expect(paddingSegment(layout, 0)).toBe('message');
    expect(paddingSegment(layout, 3)).toBe('one');
    expect(paddingSegment(layout, 10)).toBe('zero');
    expect(paddingSegment(layout, 60)).toBe('length');
  });

  it('uses a little-endian length for MD5 and spills into a second block at 56 bytes', () => {
    const layout = padMessage(new Uint8Array(56), 64, 8, true);
    expect(layout.blocks).toBe(2);
    expect(layout.padded[120]).toBe((56 * 8) & 0xff);
    expect(layout.padded[121]).toBe((56 * 8) >> 8);
  });
});
