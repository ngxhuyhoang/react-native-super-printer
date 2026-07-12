import { assertInteger, assertKnownKey, assertPattern } from './internal/assert';
import type { BarcodeOptions, BarcodeSymbology } from './types';

const GS = 0x1d;

/** `GS k` Function B symbology codes (`m` byte). */
const SYMBOLOGY_CODE: Record<BarcodeSymbology, number> = {
  'UPC-A': 0x41,
  'UPC-E': 0x42,
  EAN13: 0x43,
  EAN8: 0x44,
  CODE39: 0x45,
  ITF: 0x46,
  CODABAR: 0x47,
  CODE93: 0x48,
  CODE128: 0x49,
};

const HRI_POSITION_CODE: Record<NonNullable<BarcodeOptions['hriPosition']>, number> = {
  none: 0x00,
  above: 0x01,
  below: 0x02,
  both: 0x03,
};

const HRI_FONT_CODE: Record<NonNullable<BarcodeOptions['hriFont']>, number> = {
  A: 0x00,
  B: 0x01,
};

function asciiBytes(value: string): Uint8Array {
  const bytes = new Uint8Array(value.length);
  for (let i = 0; i < value.length; i++) {
    bytes[i] = value.charCodeAt(i);
  }
  return bytes;
}

/**
 * Validates the ORIGINAL string's UTF-16 code units, not `asciiBytes()`'s output — `asciiBytes`
 * truncates each code unit to a byte via `& 0xFF` semantics (`Uint8Array` assignment), which would
 * silently wrap a non-ASCII character (e.g. U+0100 `'Ā'` -> `0x00`) into a value that looks
 * ASCII-valid instead of being rejected.
 */
function assertAscii(value: string, label: string): void {
  for (let i = 0; i < value.length; i++) {
    if (value.charCodeAt(i) > 0x7f) {
      throw new RangeError(
        `${label} must only contain characters with code <= 0x7F (got ${JSON.stringify(value)}).`,
      );
    }
  }
}

/**
 * `{B`-prefixes CODE128 data to select code set B (letters+digits+punctuation — the practical
 * default for receipt content) unless the caller already supplied an explicit `{A`/`{B`/`{C`
 * code-set prefix themselves. A literal `{` in the data must be doubled to `{{` per spec, since
 * `{` otherwise introduces a code-set-switch sequence.
 */
function buildCode128Payload(data: string): string {
  const hasExplicitCodeSet = data.length >= 2 && data[0] === '{' && ['A', 'B', 'C'].includes(data[1] as string);
  if (hasExplicitCodeSet) {
    return data;
  }
  return `{B${data.replace(/\{/g, '{{')}`;
}

function encodeSymbologyData(symbology: BarcodeSymbology, data: string): Uint8Array {
  switch (symbology) {
    case 'UPC-A':
      assertPattern(data, /^\d{11,12}$/, 'barcode', 'UPC-A requires 11 or 12 digits');
      return asciiBytes(data);
    case 'UPC-E':
      assertPattern(data, /^\d{6,8}$/, 'barcode', 'UPC-E requires 6 to 8 digits');
      return asciiBytes(data);
    case 'EAN13':
      assertPattern(data, /^\d{12,13}$/, 'barcode', 'EAN13 requires 12 or 13 digits');
      return asciiBytes(data);
    case 'EAN8':
      assertPattern(data, /^\d{7,8}$/, 'barcode', 'EAN8 requires 7 or 8 digits');
      return asciiBytes(data);
    case 'CODE39':
      assertPattern(
        data,
        /^[0-9A-Z $%+\-./]{1,255}$/,
        'barcode',
        'CODE39 supports digits, A-Z, space, and $%+-./ (1-255 chars)',
      );
      return asciiBytes(data);
    case 'ITF':
      assertPattern(data, /^(?:\d{2}){1,127}$/, 'barcode', 'ITF requires an even number of digits (2-254)');
      return asciiBytes(data);
    case 'CODABAR':
      assertPattern(
        data,
        /^[A-D][0-9\-$:/.+]*[A-D]$/,
        'barcode',
        'CODABAR must start and end with A-D, with digits/-$:/.+ in between',
      );
      assertInteger(data.length, 2, 255, 'barcode: CODABAR length');
      return asciiBytes(data);
    case 'CODE93': {
      assertInteger(data.length, 1, 255, 'barcode: CODE93 length');
      assertAscii(data, 'barcode: CODE93 data');
      return asciiBytes(data);
    }
    case 'CODE128': {
      assertInteger(data.length, 1, 255, 'barcode: CODE128 length');
      assertAscii(data, 'barcode: CODE128 data');
      const payload = buildCode128Payload(data);
      assertInteger(payload.length, 2, 255, 'barcode: CODE128 payload length');
      return asciiBytes(payload);
    }
  }
}

/** `GS h/w/H/f` setup commands, then `GS k m n d1..dn` (Function B). */
export function barcodeCommand(data: string, options: BarcodeOptions = {}): number[] {
  const symbology = options.symbology ?? 'CODE39';
  const height = options.height ?? 80;
  const width = options.width ?? 3;
  const hriPosition = options.hriPosition ?? 'below';
  const hriFont = options.hriFont ?? 'A';

  assertInteger(height, 1, 255, 'barcode: height');
  assertInteger(width, 2, 6, 'barcode: width');
  assertKnownKey(symbology, SYMBOLOGY_CODE, 'barcode: symbology');
  assertKnownKey(hriPosition, HRI_POSITION_CODE, 'barcode: hriPosition');
  assertKnownKey(hriFont, HRI_FONT_CODE, 'barcode: hriFont');

  const payload = encodeSymbologyData(symbology, data);

  return [
    GS,
    0x68,
    height,
    GS,
    0x77,
    width,
    GS,
    0x48,
    HRI_POSITION_CODE[hriPosition],
    GS,
    0x66,
    HRI_FONT_CODE[hriFont],
    GS,
    0x6b,
    SYMBOLOGY_CODE[symbology],
    payload.length,
    ...payload,
  ];
}
