import { ditherImage } from './image-encoder';
import { assertKnownKey } from './internal/assert';
import type { ImageInput, ImageOptions } from './types';

const GS = 0x1d;

const MODE_CODE: Record<NonNullable<ImageOptions['mode']>, number> = {
  normal: 0x00,
  doubleWidth: 0x01,
  doubleHeight: 0x02,
  doubleWidthHeight: 0x03,
};

/**
 * `GS v 0 m xL xH yL yH d1..dk` — raster bit image. No hard cap on `width` tied to a specific
 * print-head resolution (384/576 dots for 58mm/80mm paper) — an over-wide image gets clipped or
 * wrapped by the printer itself, which is a physical constraint, not something this library
 * validates against.
 */
export function imageCommand(image: ImageInput, options: ImageOptions = {}): number[] {
  const { width, height, data } = image;

  if (!Number.isInteger(width) || width <= 0) {
    throw new RangeError(`image: width must be a positive integer (got ${width}).`);
  }
  if (!Number.isInteger(height) || height <= 0) {
    throw new RangeError(`image: height must be a positive integer (got ${height}).`);
  }
  if (data.length !== width * height * 4) {
    throw new RangeError(
      `image: data length does not match width*height*4 (RGBA) — expected ${width * height * 4}, got ${data.length}.`,
    );
  }

  const mode = options.mode ?? 'normal';
  assertKnownKey(mode, MODE_CODE, 'image: mode');
  const { data: bitmap } = ditherImage(width, height, data, options);

  const widthBytes = Math.ceil(width / 8);
  const xL = widthBytes & 0xff;
  const xH = (widthBytes >> 8) & 0xff;
  const yL = height & 0xff;
  const yH = (height >> 8) & 0xff;

  return [GS, 0x76, 0x30, MODE_CODE[mode], xL, xH, yL, yH, ...bitmap];
}
