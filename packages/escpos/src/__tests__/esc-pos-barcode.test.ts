import { barcodeCommand } from '../esc-pos-barcode';

describe('barcodeCommand', () => {
  it('CODE39 with all defaults produces the exact documented byte sequence', () => {
    expect(Uint8Array.from(barcodeCommand('ABC-123'))).toEqual(
      Uint8Array.from([
        0x1d,
        0x68,
        0x50, // GS h 80
        0x1d,
        0x77,
        0x03, // GS w 3
        0x1d,
        0x48,
        0x02, // GS H 2 (below)
        0x1d,
        0x66,
        0x00, // GS f 0 (Font A)
        0x1d,
        0x6b,
        0x45,
        0x07,
        0x41,
        0x42,
        0x43,
        0x2d,
        0x31,
        0x32,
        0x33, // GS k CODE39 "ABC-123"
      ]),
    );
  });

  it('custom height/width/hriPosition/hriFont reflected exactly', () => {
    const bytes = barcodeCommand('123456789012', {
      symbology: 'UPC-A',
      height: 100,
      width: 2,
      hriPosition: 'above',
      hriFont: 'B',
    });
    expect(bytes.slice(0, 12)).toEqual([
      0x1d,
      0x68,
      100, // GS h 100
      0x1d,
      0x77,
      2, // GS w 2
      0x1d,
      0x48,
      0x01, // GS H 1 (above)
      0x1d,
      0x66,
      0x01, // GS f 1 (Font B)
    ]);
  });

  it.each([
    ['UPC-A', '12345678901'],
    ['UPC-A', '123456789012'],
    ['UPC-E', '123456'],
    ['EAN13', '123456789012'],
    ['EAN13', '1234567890123'],
    ['EAN8', '1234567'],
    ['CODABAR', 'A123B'],
  ] as const)('%s accepts valid data %s', (symbology, data) => {
    expect(() => barcodeCommand(data, { symbology })).not.toThrow();
  });

  it('UPC-A rejects 10 digits', () => {
    expect(() => barcodeCommand('1234567890', { symbology: 'UPC-A' })).toThrow(RangeError);
  });

  it('EAN13 rejects a non-digit character', () => {
    expect(() => barcodeCommand('12345678901X', { symbology: 'EAN13' })).toThrow(RangeError);
  });

  it('ITF rejects an odd number of digits', () => {
    expect(() => barcodeCommand('123', { symbology: 'ITF' })).toThrow(RangeError);
  });

  it('ITF accepts an even number of digits', () => {
    expect(() => barcodeCommand('1234', { symbology: 'ITF' })).not.toThrow();
  });

  it('CODABAR rejects a missing start/stop letter', () => {
    expect(() => barcodeCommand('123456', { symbology: 'CODABAR' })).toThrow(RangeError);
  });

  it('height/width out of range throw RangeError', () => {
    expect(() => barcodeCommand('123', { symbology: 'ITF', height: 0 })).toThrow(RangeError);
    expect(() => barcodeCommand('123', { symbology: 'ITF', width: 1 })).toThrow(RangeError);
    expect(() => barcodeCommand('123', { symbology: 'ITF', width: 7 })).toThrow(RangeError);
  });

  describe('CODE128', () => {
    function asciiCodes(value: string): number[] {
      return Array.from(value).map(c => c.charCodeAt(0));
    }

    it('auto-prefixes plain data with {B, counting the prefix in n', () => {
      const bytes = barcodeCommand('ABC', { symbology: 'CODE128' });
      const payload = asciiCodes('{BABC'); // '{B' prefix + 'ABC'
      expect(bytes.slice(-2 - payload.length)).toEqual([0x49, payload.length, ...payload]);
    });

    it('doubles a literal { in the data and counts it in n', () => {
      const bytes = barcodeCommand('A{B', { symbology: 'CODE128' });
      const payload = asciiCodes('{BA{{B'); // '{B' prefix + 'A{B' with '{' doubled
      expect(bytes.slice(-2 - payload.length)).toEqual([0x49, payload.length, ...payload]);
    });

    it('passes data through unmodified when it already starts with an explicit code-set prefix', () => {
      const bytes = barcodeCommand('{A123', { symbology: 'CODE128' });
      const payload = asciiCodes('{A123');
      expect(bytes.slice(-2 - payload.length)).toEqual([0x49, payload.length, ...payload]);
    });

    it('rejects empty data instead of emitting a content-free barcode', () => {
      expect(() => barcodeCommand('', { symbology: 'CODE128' })).toThrow(RangeError);
    });
  });

  describe('CODE93/CODE128 ASCII validation', () => {
    it('rejects a non-ASCII character instead of silently truncating it to a valid-looking byte', () => {
      // U+0100 'Ā' would truncate to 0x00, and U+0141 'Ł' would truncate to 0x41 ('A') if
      // asciiBytes()'s output were validated instead of the original string.
      expect(() => barcodeCommand('Ā', { symbology: 'CODE93' })).toThrow(RangeError);
      expect(() => barcodeCommand('Ł', { symbology: 'CODE93' })).toThrow(RangeError);
      expect(() => barcodeCommand('ABĀ', { symbology: 'CODE128' })).toThrow(RangeError);
    });
  });

  describe('unsupported enum values', () => {
    it('rejects an unsupported symbology/hriPosition/hriFont reaching past the type system', () => {
      expect(() => barcodeCommand('ABC', { symbology: 'FAKE' as never })).toThrow(RangeError);
      expect(() => barcodeCommand('ABC', { hriPosition: 'fake' as never })).toThrow(RangeError);
      expect(() => barcodeCommand('ABC', { hriFont: 'fake' as never })).toThrow(RangeError);
    });
  });
});
