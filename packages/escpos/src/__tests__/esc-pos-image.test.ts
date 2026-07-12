import { imageCommand } from '../esc-pos-image';

describe('imageCommand', () => {
  it('8x2 solid opaque-black image produces the exact documented byte sequence', () => {
    const data = new Uint8Array(8 * 2 * 4);
    for (let i = 0; i < 8 * 2; i++) {
      data[i * 4 + 3] = 255; // opaque black (R/G/B stay 0)
    }
    expect(Uint8Array.from(imageCommand({ width: 8, height: 2, data }))).toEqual(
      Uint8Array.from([0x1d, 0x76, 0x30, 0x00, 0x01, 0x00, 0x02, 0x00, 0xff, 0xff]),
    );
  });

  it('mode "doubleWidthHeight" sets m=0x03', () => {
    const data = new Uint8Array(8 * 1 * 4);
    const bytes = imageCommand({ width: 8, height: 1, data }, { mode: 'doubleWidthHeight' });
    expect(bytes[3]).toBe(0x03);
  });

  it('rejects data whose length does not match width*height*4', () => {
    expect(() => imageCommand({ width: 8, height: 1, data: new Uint8Array(10) })).toThrow(RangeError);
  });

  it('rejects a non-positive width/height', () => {
    expect(() => imageCommand({ width: 0, height: 1, data: new Uint8Array(0) })).toThrow(RangeError);
    expect(() => imageCommand({ width: 1, height: -1, data: new Uint8Array(0) })).toThrow(RangeError);
  });

  it('rejects an unsupported mode reaching past the type system', () => {
    const data = new Uint8Array(8 * 1 * 4);
    expect(() => imageCommand({ width: 8, height: 1, data }, { mode: 'fake' as never })).toThrow(RangeError);
  });
});
