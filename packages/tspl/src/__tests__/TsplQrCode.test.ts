import { qrCodeCommand } from '../TsplQrCode';

describe('qrCodeCommand', () => {
  it('all defaults', () => {
    expect(qrCodeCommand(20, 20, 'Hello')).toBe('QRCODE 20,20,M,5,A,0,"Hello"');
  });

  it('custom errorCorrection/cellWidth/rotation reflected exactly', () => {
    expect(qrCodeCommand(0, 0, 'x', { errorCorrection: 'H', cellWidth: 8, rotation: 90 })).toBe(
      'QRCODE 0,0,H,8,A,90,"x"',
    );
  });

  it.each(['L', 'M', 'Q', 'H'] as const)('errorCorrection %s is the literal ASCII letter, no numeric mapping', (ecc) => {
    expect(qrCodeCommand(0, 0, 'x', { errorCorrection: ecc })).toContain(`,${ecc},`);
  });

  it('cellWidth out of range throws', () => {
    expect(() => qrCodeCommand(0, 0, 'x', { cellWidth: 0 })).toThrow(RangeError);
    expect(() => qrCodeCommand(0, 0, 'x', { cellWidth: 11 })).toThrow(RangeError);
  });

  it('empty data throws', () => {
    expect(() => qrCodeCommand(0, 0, '')).toThrow(RangeError);
  });

  it('data containing a double quote throws', () => {
    expect(() => qrCodeCommand(0, 0, 'bad "quote"')).toThrow(RangeError);
  });

  it('data exceeding the maximum QR capacity throws', () => {
    expect(() => qrCodeCommand(0, 0, 'a'.repeat(7090))).toThrow(RangeError);
  });

  it('data at the maximum QR capacity does not throw', () => {
    expect(() => qrCodeCommand(0, 0, 'a'.repeat(7089))).not.toThrow();
  });

  it('rejects an invalid rotation', () => {
    expect(() => qrCodeCommand(0, 0, 'x', { rotation: 45 as never })).toThrow(RangeError);
  });
});
