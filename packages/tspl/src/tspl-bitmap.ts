import { ByteWriter } from './byte-writer';
import { ditherImage } from './image-encoder';
import { assertInteger, assertKnownKey } from './internal/assert';
import { encodeUtf8 } from './internal/encode-utf8';
import type { BitmapMode, BitmapOptions, ImageInput } from './types';

const MODE_CODE: Record<BitmapMode, number> = {
  overwrite: 0,
  or: 1,
  xor: 2,
};

function flipBits(data: Uint8Array): Uint8Array {
  const out = new Uint8Array(data.length);
  for (let i = 0; i < data.length; i++) {
    out[i] = ~(data[i] as number) & 0xff;
  }
  return out;
}

/**
 * `BITMAP x,y,widthBytes,height,mode,<binary 1bpp pixel rows><CRLF>`. The header declares the
 * exact byte count via `width`×`height`, so the printer knows exactly how many bytes to consume
 * — embedded `0x0D`/`0x0A` byte VALUES inside the pixel data are never misread as a line
 * terminator, unlike every other command in this package (all pure ASCII text).
 *
 * `ditherImage()` always outputs `1 = black`. TSPL's `BITMAP` convention is the OPPOSITE
 * (`0 = black, 1 = white`) — verified against independent real-world TSPL implementations, not
 * assumed from ESC/POS's convention. This function flips the bits by default to match; pass
 * `invert: true` to skip that flip if your printer's firmware disagrees. See `BitmapOptions`.
 */
export function bitmapCommand(x: number, y: number, image: ImageInput, options: BitmapOptions = {}): Uint8Array {
  const { width, height, data } = image;

  if (!Number.isInteger(width) || width <= 0) {
    throw new RangeError(`bitmap: width must be a positive integer (got ${width}).`);
  }
  if (!Number.isInteger(height) || height <= 0) {
    throw new RangeError(`bitmap: height must be a positive integer (got ${height}).`);
  }
  if (data.length !== width * height * 4) {
    throw new RangeError(
      `bitmap: data length does not match width*height*4 (RGBA) — expected ${width * height * 4}, got ${data.length}.`,
    );
  }
  assertInteger(x, -100_000, 100_000, 'bitmap: x');
  assertInteger(y, -100_000, 100_000, 'bitmap: y');

  const mode = options.mode ?? 'overwrite';
  assertKnownKey(mode, MODE_CODE, 'bitmap: mode');
  const invert = options.invert ?? false;
  const { data: dithered } = ditherImage(width, height, data, options);
  const pixels = invert ? dithered : flipBits(dithered);
  const widthBytes = Math.ceil(width / 8);

  const header = `BITMAP ${x},${y},${widthBytes},${height},${MODE_CODE[mode]},`;
  return new ByteWriter().pushChunk(encodeUtf8(header)).pushChunk(pixels).pushBytes(0x0d, 0x0a).toUint8Array();
}
