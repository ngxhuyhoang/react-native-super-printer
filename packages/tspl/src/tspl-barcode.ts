import { assertInteger, assertPattern } from './internal/assert';
import { assertRotation, assertTsplString } from './tspl-commands';
import type { BarcodeOptions, BarcodeSymbology } from './types';

/** TSC barcode type strings. TSPL's `"128"` type auto-selects the Code128 character subset from
 *  content — unlike ESC/POS, no `{A`/`{B`/`{C` code-set-prefix dance is needed here. */
const SYMBOLOGY_CODE: Record<BarcodeSymbology, string> = {
  'UPC-A': 'UPCA',
  'UPC-E': 'UPCE',
  EAN13: 'EAN13',
  EAN8: 'EAN8',
  CODE39: '39',
  ITF: '25',
  CODABAR: 'CODA',
  CODE93: '93',
  CODE128: '128',
};

function validateData(symbology: BarcodeSymbology, data: string): void {
  switch (symbology) {
    case 'UPC-A':
      assertPattern(data, /^\d{11,12}$/, 'barcode', 'UPC-A requires 11 or 12 digits');
      return;
    case 'UPC-E':
      assertPattern(data, /^\d{6,8}$/, 'barcode', 'UPC-E requires 6 to 8 digits');
      return;
    case 'EAN13':
      assertPattern(data, /^\d{12,13}$/, 'barcode', 'EAN13 requires 12 or 13 digits');
      return;
    case 'EAN8':
      assertPattern(data, /^\d{7,8}$/, 'barcode', 'EAN8 requires 7 or 8 digits');
      return;
    case 'CODE39':
      assertPattern(
        data,
        /^[0-9A-Z $%+\-./]{1,255}$/,
        'barcode',
        'CODE39 supports digits, A-Z, space, and $%+-./ (1-255 chars)',
      );
      return;
    case 'ITF':
      assertPattern(data, /^(?:\d{2}){1,127}$/, 'barcode', 'ITF requires an even number of digits (2-254)');
      return;
    case 'CODABAR':
      assertPattern(
        data,
        /^[A-D][0-9\-$:/.+]*[A-D]$/,
        'barcode',
        'CODABAR must start and end with A-D, with digits/-$:/.+ in between',
      );
      assertInteger(data.length, 2, 255, 'barcode: CODABAR length');
      return;
    case 'CODE93':
      assertInteger(data.length, 1, 255, 'barcode: CODE93 length');
      assertTsplString(data, 'barcode: CODE93 data');
      return;
    case 'CODE128':
      assertInteger(data.length, 1, 255, 'barcode: CODE128 length');
      assertTsplString(data, 'barcode: CODE128 data');
      return;
    default:
      throw new RangeError(`barcode: unsupported symbology (got ${JSON.stringify(symbology)}).`);
  }
}

/** `BARCODE x,y,"type",height,humanReadable,rotation,narrow,wide,"data"`. */
export function barcodeCommand(x: number, y: number, data: string, options: BarcodeOptions = {}): string {
  const symbology = options.symbology ?? 'CODE39';
  const height = options.height ?? 80;
  const humanReadable = options.humanReadable ?? true;
  const rotation = options.rotation ?? 0;
  const narrow = options.narrow ?? 2;
  const wide = options.wide ?? 4;

  assertInteger(x, -100_000, 100_000, 'barcode: x');
  assertInteger(y, -100_000, 100_000, 'barcode: y');
  assertInteger(height, 1, 999, 'barcode: height');
  assertRotation(rotation, 'barcode: rotation');
  assertInteger(narrow, 1, 10, 'barcode: narrow');
  assertInteger(wide, 1, 10, 'barcode: wide');
  validateData(symbology, data);

  return `BARCODE ${x},${y},"${SYMBOLOGY_CODE[symbology]}",${height},${humanReadable ? 1 : 0},${rotation},${narrow},${wide},"${data}"`;
}
