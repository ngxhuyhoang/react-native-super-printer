import { bitmapCommand } from '../tspl-bitmap';

const decoder = new TextDecoder();

function allBlack(width: number, height: number): Uint8Array {
  const data = new Uint8Array(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    data[i * 4 + 3] = 255; // opaque black (R/G/B stay 0)
  }
  return data;
}

describe('bitmapCommand', () => {
  it('rejects data whose length does not match width*height*4', () => {
    expect(() => bitmapCommand(0, 0, { width: 8, height: 1, data: new Uint8Array(10) })).toThrow(RangeError);
  });

  it('rejects a non-positive width/height', () => {
    expect(() => bitmapCommand(0, 0, { width: 0, height: 1, data: new Uint8Array(0) })).toThrow(RangeError);
    expect(() => bitmapCommand(0, 0, { width: 1, height: -1, data: new Uint8Array(0) })).toThrow(RangeError);
  });

  it(
    'default polarity: an all-black image dithers to 0xFF then FLIPS to 0x00 in the command output ' +
      '— regression guard for the TSPL/ESC-POS polarity difference (see tspl-bitmap.ts doc comment)',
    () => {
      const bytes = bitmapCommand(0, 0, { width: 8, height: 1, data: allBlack(8, 1) });
      const header = decoder.decode(bytes.slice(0, bytes.length - 3)); // strip pixel byte + CRLF
      expect(header).toBe('BITMAP 0,0,1,1,0,');
      expect(bytes[bytes.length - 3]).toBe(0x00); // the pixel byte itself, flipped
      expect(bytes.slice(-2)).toEqual(Uint8Array.from([0x0d, 0x0a]));
    },
  );

  it('invert: true skips the automatic flip (raw 1=black dither output)', () => {
    const bytes = bitmapCommand(0, 0, { width: 8, height: 1, data: allBlack(8, 1) }, { invert: true });
    expect(bytes[bytes.length - 3]).toBe(0xff);
  });

  it.each([
    ['overwrite', 0],
    ['or', 1],
    ['xor', 2],
  ] as const)('mode %s -> header mode digit %d', (mode, digit) => {
    const bytes = bitmapCommand(0, 0, { width: 8, height: 1, data: allBlack(8, 1) }, { mode });
    const header = decoder.decode(bytes.slice(0, bytes.length - 3));
    expect(header).toBe(`BITMAP 0,0,1,1,${digit},`);
  });

  it('a 9px-wide row pads to 2 bytes/row in the header', () => {
    const bytes = bitmapCommand(0, 0, { width: 9, height: 1, data: allBlack(9, 1) });
    const header = decoder.decode(bytes.slice(0, bytes.length - 4)); // strip 2 pixel bytes + CRLF
    expect(header).toBe('BITMAP 0,0,2,1,0,');
  });

  it('rejects an unsupported mode reaching past the type system', () => {
    expect(() => bitmapCommand(0, 0, { width: 8, height: 1, data: allBlack(8, 1) }, { mode: 'fake' as never })).toThrow(
      RangeError,
    );
  });
});
