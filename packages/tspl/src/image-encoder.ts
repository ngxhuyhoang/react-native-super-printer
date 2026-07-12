export interface DitheredBitmap {
  width: number;
  height: number;
  /** 1bpp rows, MSB-first, `ceil(width / 8)` bytes per row, `1` = black dot. */
  data: Uint8Array;
}

export interface DitherOptions {
  /** Floyd–Steinberg error-diffusion dithering. Defaults to `true`. */
  dither?: boolean;
  /** 0-255 cutoff used only when `dither: false`. Defaults to `128`. */
  threshold?: number;
}

/**
 * Converts RGBA pixels to a 1-bit-per-pixel monochrome bitmap for thermal printing, which has no
 * gray ink — a dot is burned black or it isn't. Floyd–Steinberg error diffusion (the default) is
 * what makes a dithered photo or gradient still read as recognizable at 1bpp: each pixel's
 * rounding error is carried into not-yet-processed neighbors, so the LOCAL DENSITY of black dots
 * approximates the true local gray level, instead of collapsing straight into hard-edged
 * black/white banding the way an independent flat-threshold comparison would.
 *
 * Always outputs `1 = black` — protocol-agnostic. `tspl-bitmap.ts` flips this to TSPL's own
 * `0 = black` convention where needed; this file has no TSPL (or ESC/POS) specific knowledge.
 */
export function ditherImage(
  width: number,
  height: number,
  rgba: Uint8Array,
  options: DitherOptions = {},
): DitheredBitmap {
  const dither = options.dither ?? true;
  const threshold = options.threshold ?? 128;

  const gray = new Float64Array(width * height);
  for (let i = 0; i < width * height; i++) {
    const r = rgba[i * 4] as number;
    const g = rgba[i * 4 + 1] as number;
    const b = rgba[i * 4 + 2] as number;
    const a = rgba[i * 4 + 3] as number;
    // ITU-R BT.601 luma, composited over a white background so transparent pixels read as
    // unprinted paper rather than black.
    const luma = 0.299 * r + 0.587 * g + 0.114 * b;
    gray[i] = luma * (a / 255) + 255 * (1 - a / 255);
  }

  const widthBytes = Math.ceil(width / 8);
  const packed = new Uint8Array(widthBytes * height);

  const setDot = (x: number, y: number) => {
    (packed[y * widthBytes + (x >> 3)] as number) |= 0x80 >> (x & 7);
  };

  if (!dither) {
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        if ((gray[y * width + x] as number) < threshold) {
          setDot(x, y);
        }
      }
    }
    return { width, height, data: packed };
  }

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = y * width + x;
      const oldValue = gray[idx] as number;
      const newValue = oldValue < 128 ? 0 : 255;
      if (newValue === 0) {
        setDot(x, y);
      }
      const error = oldValue - newValue;
      if (x + 1 < width) {
        gray[idx + 1] = (gray[idx + 1] as number) + error * (7 / 16);
      }
      if (x - 1 >= 0 && y + 1 < height) {
        gray[idx - 1 + width] = (gray[idx - 1 + width] as number) + error * (3 / 16);
      }
      if (y + 1 < height) {
        gray[idx + width] = (gray[idx + width] as number) + error * (5 / 16);
      }
      if (x + 1 < width && y + 1 < height) {
        gray[idx + 1 + width] = (gray[idx + 1 + width] as number) + error * (1 / 16);
      }
    }
  }

  return { width, height, data: packed };
}
