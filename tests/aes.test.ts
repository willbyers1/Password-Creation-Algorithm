import { describe, expect, it } from 'vitest';
import { aesGcmDecrypt, aesGcmEncrypt, decryptWithPassword, encryptWithPassword } from '../src/algorithms/aes';
import { buf, fromBase64, fromHex, toHex } from '../src/algorithms/encoding';

async function rawKey(hex: string) {
  return crypto.subtle.importKey('raw', buf(fromHex(hex)), 'AES-GCM', false, ['encrypt', 'decrypt']);
}

describe('AES-256-GCM', () => {
  it('matches the GCM specification test cases 13 and 14 (256-bit zero key)', async () => {
    const key = await rawKey('00'.repeat(32));
    const iv = new Uint8Array(12);
    expect(toHex(await aesGcmEncrypt(key, iv, new Uint8Array(0)))).toBe('530f8afbc74536b9a963b4f1c4cb738b');
    expect(toHex(await aesGcmEncrypt(key, iv, new Uint8Array(16)))).toBe(
      'cea7403d4d606b6e074ec5d3baf39d18' + 'd0d1c8a799996bf0265b98b5d48ab919',
    );
  });

  it('round-trips: decrypting the output with the password gives the password back', async () => {
    const salt = fromHex('aa'.repeat(16));
    const iv = fromHex('bb'.repeat(12));
    for (const password of ['hunter2', 'ünïcödé 🔐🦄', 'x'.repeat(128)]) {
      const { output } = await encryptWithPassword(password, salt, iv, 1000);
      const bytes = fromBase64(output);
      expect(toHex(bytes.slice(0, 16))).toBe('aa'.repeat(16));
      expect(toHex(bytes.slice(16, 28))).toBe('bb'.repeat(12));
      expect(await decryptWithPassword(password, output, 1000)).toBe(password);
    }
  });

  it('rejects a wrong password (authentication tag mismatch)', async () => {
    const { output } = await encryptWithPassword('right', new Uint8Array(16), new Uint8Array(12), 1000);
    await expect(decryptWithPassword('wrong', output, 1000)).rejects.toThrow();
  });

  it('rejects tampered ciphertext', async () => {
    const key = await rawKey('11'.repeat(32));
    const iv = new Uint8Array(12);
    const ct = await aesGcmEncrypt(key, iv, new TextEncoder().encode('secret'));
    ct[0] ^= 1;
    await expect(aesGcmDecrypt(key, iv, ct)).rejects.toThrow();
  });
});
