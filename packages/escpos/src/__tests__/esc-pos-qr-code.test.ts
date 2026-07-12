import { qrCodeCommand } from '../esc-pos-qr-code';

describe('qrCodeCommand', () => {
  it('produces the exact documented byte sequence with all defaults', () => {
    expect(Uint8Array.from(qrCodeCommand('hello'))).toEqual(
      Uint8Array.from([
        0x1d,
        0x28,
        0x6b,
        0x04,
        0x00,
        0x31,
        0x41,
        0x32,
        0x00, // select model 2
        0x1d,
        0x28,
        0x6b,
        0x03,
        0x00,
        0x31,
        0x43,
        0x06, // module size 6
        0x1d,
        0x28,
        0x6b,
        0x03,
        0x00,
        0x31,
        0x45,
        0x31, // error correction M
        0x1d,
        0x28,
        0x6b,
        0x08,
        0x00,
        0x31,
        0x50,
        0x30,
        0x68,
        0x65,
        0x6c,
        0x6c,
        0x6f, // store "hello"
        0x1d,
        0x28,
        0x6b,
        0x03,
        0x00,
        0x31,
        0x51,
        0x30, // print
      ]),
    );
  });

  it.each([
    ['L', 0x30],
    ['M', 0x31],
    ['Q', 0x32],
    ['H', 0x33],
  ] as const)('errorCorrection %s maps to 0x%s', (level, code) => {
    const bytes = qrCodeCommand('x', { errorCorrection: level });
    // segments: select-model (9 bytes) + module-size (8 bytes) + error-correction (8 bytes) —
    // the error-correction command's n byte is the last byte of that 3rd segment.
    expect(bytes[9 + 8 + 8 - 1]).toBe(code);
  });

  it.each([
    [1, 0x31],
    [2, 0x32],
  ] as const)('model %d maps to n1=0x%s', (model, n1) => {
    const bytes = qrCodeCommand('x', { model });
    // the select-model command is the 1st, 9 bytes total, n1 is the 8th byte (index 7)
    expect(bytes[7]).toBe(n1);
  });

  it('moduleSize out of range throws RangeError', () => {
    expect(() => qrCodeCommand('x', { moduleSize: 0 })).toThrow(RangeError);
    expect(() => qrCodeCommand('x', { moduleSize: 17 })).toThrow(RangeError);
  });

  it('empty data throws RangeError', () => {
    expect(() => qrCodeCommand('')).toThrow(RangeError);
  });

  it('data exceeding the maximum QR capacity for the default (M) error correction throws RangeError', () => {
    expect(() => qrCodeCommand('a'.repeat(2332))).toThrow(RangeError);
  });

  it('data at the maximum QR capacity for the default (M) error correction does not throw', () => {
    expect(() => qrCodeCommand('a'.repeat(2331))).not.toThrow();
  });

  it.each([
    ['L', 2953],
    ['M', 2331],
    ['Q', 1663],
    ['H', 1273],
  ] as const)('errorCorrection %s caps byte-mode data at %d bytes', (errorCorrection, max) => {
    expect(() => qrCodeCommand('a'.repeat(max), { errorCorrection })).not.toThrow();
    expect(() => qrCodeCommand('a'.repeat(max + 1), { errorCorrection })).toThrow(RangeError);
  });

  it('computes the store-length header from UTF-8 byte length, not string.length', () => {
    // 'ế' is 1 JS string character but 3 UTF-8 bytes
    const bytes = qrCodeCommand('ế');
    // store-data command: pL/pH are bytes 4 and 5 (index 3, 4) of the 4th command segment
    const storeCommandStart = 9 + 8 + 8; // after select-model(9) + module-size(8) + error-correction(8)
    const pL = bytes[storeCommandStart + 3];
    const pH = bytes[storeCommandStart + 4];
    expect(pL).toBe(3 + 3); // 3 UTF-8 bytes + 3
    expect(pH).toBe(0);
  });
});
