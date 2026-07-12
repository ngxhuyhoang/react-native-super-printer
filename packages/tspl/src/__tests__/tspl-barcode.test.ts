import { barcodeCommand } from '../tspl-barcode';

describe('barcodeCommand', () => {
  it('CODE39 with all defaults', () => {
    expect(barcodeCommand(10, 10, 'ABC-123')).toBe('BARCODE 10,10,"39",80,1,0,2,4,"ABC-123"');
  });

  it('custom options reflected exactly', () => {
    expect(
      barcodeCommand(0, 0, 'ABCDEF', {
        symbology: 'CODE128',
        height: 100,
        humanReadable: false,
        rotation: 180,
        narrow: 3,
        wide: 6,
      }),
    ).toBe('BARCODE 0,0,"128",100,0,180,3,6,"ABCDEF"');
  });

  it.each([
    ['UPC-A', 'UPCA'],
    ['UPC-E', 'UPCE'],
    ['EAN13', 'EAN13'],
    ['EAN8', 'EAN8'],
    ['CODE39', '39'],
    ['ITF', '25'],
    ['CODABAR', 'CODA'],
    ['CODE93', '93'],
    ['CODE128', '128'],
  ] as const)('%s maps to TSC type string "%s"', (symbology, tscType) => {
    const validData: Record<string, string> = {
      'UPC-A': '12345678901',
      'UPC-E': '123456',
      EAN13: '123456789012',
      EAN8: '1234567',
      CODE39: 'ABC',
      ITF: '1234',
      CODABAR: 'A123B',
      CODE93: 'ABC',
      CODE128: 'ABC',
    };
    const command = barcodeCommand(0, 0, validData[symbology] as string, { symbology });
    expect(command).toContain(`"${tscType}"`);
  });

  it('does not need CODE128 code-set prefixing (unlike ESC/POS)', () => {
    expect(barcodeCommand(0, 0, 'ABC', { symbology: 'CODE128' })).toBe('BARCODE 0,0,"128",80,1,0,2,4,"ABC"');
  });

  it('UPC-A rejects 10 digits', () => {
    expect(() => barcodeCommand(0, 0, '1234567890', { symbology: 'UPC-A' })).toThrow(RangeError);
  });

  it('EAN13 rejects a non-digit character', () => {
    expect(() => barcodeCommand(0, 0, '12345678901X', { symbology: 'EAN13' })).toThrow(RangeError);
  });

  it('ITF rejects an odd number of digits', () => {
    expect(() => barcodeCommand(0, 0, '123', { symbology: 'ITF' })).toThrow(RangeError);
  });

  it('CODABAR rejects a missing start/stop letter', () => {
    expect(() => barcodeCommand(0, 0, '123456', { symbology: 'CODABAR' })).toThrow(RangeError);
  });

  it('height/narrow/wide out of range throw RangeError', () => {
    expect(() => barcodeCommand(0, 0, 'ABC', { symbology: 'CODE39', height: 0 })).toThrow(RangeError);
    expect(() => barcodeCommand(0, 0, 'ABC', { symbology: 'CODE39', narrow: 0 })).toThrow(RangeError);
    expect(() => barcodeCommand(0, 0, 'ABC', { symbology: 'CODE39', wide: 11 })).toThrow(RangeError);
  });

  it('rejects an invalid rotation', () => {
    expect(() => barcodeCommand(0, 0, 'ABC', { symbology: 'CODE39', rotation: 45 as never })).toThrow(RangeError);
  });

  it('rejects an unsupported symbology reaching past the type system instead of emitting a literal "undefined"', () => {
    expect(() => barcodeCommand(0, 0, 'ABC', { symbology: 'FAKE' as never })).toThrow(RangeError);
  });
});
