export type Alignment = 'left' | 'center' | 'right';
export type UnderlineMode = 'none' | 'single' | 'double';
export type CutMode = 'full' | 'partial';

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
  /** Bar height in dots, 1-255. Defaults to `80`. */
  height?: number;
  /** Module (bar) width in dots, 2-6. Defaults to `3`. */
  width?: number;
  /** Human-readable text position relative to the bars. Defaults to `'below'`. */
  hriPosition?: 'none' | 'above' | 'below' | 'both';
  /** Font used for the human-readable text. Defaults to `'A'`. */
  hriFont?: 'A' | 'B';
}

export type QrErrorCorrection = 'L' | 'M' | 'Q' | 'H';

export interface QrCodeOptions {
  /** Defaults to `2`. */
  model?: 1 | 2;
  /** Dots per module, 1-16. Defaults to `6`. */
  moduleSize?: number;
  /** Defaults to `'M'`. */
  errorCorrection?: QrErrorCorrection;
}

export type ImageMode = 'normal' | 'doubleWidth' | 'doubleHeight' | 'doubleWidthHeight';

export interface ImageInput {
  width: number;
  height: number;
  /**
   * RGBA pixel data, `width * height * 4` bytes. Decoding an image FILE (JPEG/PNG/...) into
   * pixels is the caller's responsibility — this package has zero dependency on any image codec,
   * which is what keeps it usable outside React Native entirely.
   */
  data: Uint8Array;
}

export interface ImageOptions {
  /** Floyd–Steinberg error-diffusion dithering. Defaults to `true` — turn off for flat
   *  logos/line-art, where a flat threshold often looks cleaner than diffused error. */
  dither?: boolean;
  /** 0-255 cutoff used only when `dither: false`. Defaults to `128`. */
  threshold?: number;
  /** Defaults to `'normal'`. */
  mode?: ImageMode;
}
