export type Rotation = 0 | 90 | 180 | 270;

export interface TextOptions {
  /** Built-in font number as a string (e.g. `'1'`), or a downloaded font's filename (e.g.
   *  `'TSS24.BF2'`) — passed through opaquely, since the number-to-glyph-size mapping isn't
   *  standardized across printer clones. Defaults to `'1'`. */
  font?: string;
  /** Defaults to `0`. */
  rotation?: Rotation;
  /** 1-10. Defaults to `1`. */
  xMultiplier?: number;
  /** 1-10. Defaults to `1`. */
  yMultiplier?: number;
  /**
   * Omitted entirely unless set — older TSPL1-only firmware doesn't support this trailing field,
   * and always including it risks the printer misreading it as the start of the content field.
   */
  alignment?: 'left' | 'center' | 'right';
}

export type BarcodeSymbology =
  | 'UPC-A'
  | 'UPC-E'
  | 'EAN13'
  | 'EAN8'
  | 'CODE39'
  | 'ITF'
  | 'CODABAR'
  | 'CODE93'
  | 'CODE128';

export interface BarcodeOptions {
  /** Defaults to `'CODE39'`. */
  symbology?: BarcodeSymbology;
  /** Bar height in dots. Defaults to `80`. */
  height?: number;
  /** Print the human-readable text under the bars. Defaults to `true`. */
  humanReadable?: boolean;
  /** Defaults to `0`. */
  rotation?: Rotation;
  /** Narrow bar width in dots, 1-10. Defaults to `2`. */
  narrow?: number;
  /** Wide bar width in dots, 1-10 — only visually relevant for variable-width symbologies
   *  (CODE39/ITF/CODABAR); TSPL still requires the field for fixed-width types like CODE128,
   *  where the printer simply ignores it. Defaults to `4`. */
  wide?: number;
}

export type QrErrorCorrection = 'L' | 'M' | 'Q' | 'H';

export interface QrCodeOptions {
  /** Defaults to `'M'`. */
  errorCorrection?: QrErrorCorrection;
  /** Dots per module, 1-10. Defaults to `5`. */
  cellWidth?: number;
  /** Defaults to `0`. */
  rotation?: Rotation;
}

export interface ImageInput {
  width: number;
  height: number;
  /** RGBA pixel data, `width * height * 4` bytes. Decoding an image FILE into pixels is the
   *  caller's responsibility — this package has zero dependency on any image codec. */
  data: Uint8Array;
}

export type BitmapMode = 'overwrite' | 'or' | 'xor';

export interface BitmapOptions {
  /** Floyd–Steinberg error-diffusion dithering. Defaults to `true`. */
  dither?: boolean;
  /** 0-255 cutoff used only when `dither: false`. Defaults to `128`. */
  threshold?: number;
  /** Defaults to `'overwrite'`. */
  mode?: BitmapMode;
  /**
   * TSPL's `BITMAP` convention is `0 = printed/black, 1 = white` — the OPPOSITE of this
   * package's `ImageEncoder` (and `@super-printer/escpos`'s raster image), which always
   * produces `1 = black`. By default this method auto-flips `ImageEncoder`'s output to match
   * TSPL's convention, so the common case just works. Set `invert: true` to SKIP that automatic
   * flip (send `ImageEncoder`'s raw `1 = black` output unflipped) if your specific printer's
   * firmware disagrees with the documented majority convention — verified against independent
   * real-world TSPL implementations, not the official manual text directly; sanity-check on real
   * hardware before trusting either polarity. Defaults to `false`.
   */
  invert?: boolean;
}
