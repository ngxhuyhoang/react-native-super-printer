import { ditherImage } from '../image-encoder';

describe('ditherImage', () => {
  it('1x1 opaque white -> unset bit', () => {
    const { data } = ditherImage(1, 1, Uint8Array.from([255, 255, 255, 255]));
    expect(data).toEqual(Uint8Array.from([0x00]));
  });

  it('1x1 opaque black -> set bit, padded', () => {
    const { data } = ditherImage(1, 1, Uint8Array.from([0, 0, 0, 255]));
    expect(data).toEqual(Uint8Array.from([0x80]));
  });

  it('1x1 fully transparent -> composited to white -> unset bit', () => {
    const { data } = ditherImage(1, 1, Uint8Array.from([0, 0, 0, 0]));
    expect(data).toEqual(Uint8Array.from([0x00]));
  });

  it('8x1 alternating black/white row -> 0xAA (deterministic, no error accumulation for pure 0/255 input)', () => {
    const rgba = new Uint8Array(8 * 4);
    for (let x = 0; x < 8; x++) {
      const value = x % 2 === 0 ? 0 : 255;
      rgba[x * 4] = value;
      rgba[x * 4 + 1] = value;
      rgba[x * 4 + 2] = value;
      rgba[x * 4 + 3] = 255;
    }
    const { data } = ditherImage(8, 1, rgba);
    expect(data).toEqual(Uint8Array.from([0xaa]));
  });

  it('9x1 all-black row -> 2 bytes, second byte padded', () => {
    const rgba = new Uint8Array(9 * 4);
    for (let x = 0; x < 9; x++) {
      rgba[x * 4 + 3] = 255; // R/G/B stay 0 (black), alpha opaque
    }
    const { data } = ditherImage(9, 1, rgba);
    expect(data).toEqual(Uint8Array.from([0xff, 0x80]));
  });

  it('2x1 row [96, 160] dithers to 0x80 (hand-worked Floyd-Steinberg example)', () => {
    const rgba = Uint8Array.from([96, 96, 96, 255, 160, 160, 160, 255]);
    const { data } = ditherImage(2, 1, rgba);
    expect(data).toEqual(Uint8Array.from([0x80]));
  });

  it('dither: false applies a flat threshold with no error diffusion', () => {
    const rgba = new Uint8Array(4 * 4);
    for (let x = 0; x < 4; x++) {
      rgba[x * 4] = 90;
      rgba[x * 4 + 1] = 90;
      rgba[x * 4 + 2] = 90;
      rgba[x * 4 + 3] = 255;
    }
    const { data } = ditherImage(4, 1, rgba, { dither: false, threshold: 100 });
    // all 4 pixels are below the threshold -> all bits set -> 1111 0000 (padded)
    expect(data).toEqual(Uint8Array.from([0xf0]));
  });
});
