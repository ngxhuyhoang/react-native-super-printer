import { assertInteger, assertNonEmpty } from './internal/assert';
import { encodeUtf8 } from './internal/encode-utf8';
import { assertRotation, assertTsplString } from './tspl-commands';
import type { QrCodeOptions, QrErrorCorrection } from './types';

/** QR version-40's theoretical byte-mode data capacity, by error-correction level — the practical
 *  upper bound this function can ever accept for a given `errorCorrection`. (Not the larger
 *  numeric-mode capacity: arbitrary string content forces byte-mode encoding, so numeric-mode's
 *  ceiling never actually applies here.) Same protocol-agnostic table `@super-printer/escpos`'s
 *  QR command uses. */
const MAX_QR_BYTES: Record<QrErrorCorrection, number> = {
  L: 2953,
  M: 2331,
  Q: 1663,
  H: 1273,
};

/**
 * `QRCODE x,y,ECC,cellWidth,mode,rotation,"data"`. Unlike ESC/POS's numeric error-correction
 * byte, TSPL's ECC level is the literal ASCII letter (`L`/`M`/`Q`/`H`) — no mapping needed. Mode
 * is hardcoded to `A` (Auto) — TSPL's `M` (Manual) mode needs a multi-segment character-mode
 * encoding scheme this package doesn't implement; use `raw()` if you need it.
 */
export function qrCodeCommand(x: number, y: number, data: string, options: QrCodeOptions = {}): string {
  const errorCorrection = options.errorCorrection ?? 'M';
  const cellWidth = options.cellWidth ?? 5;
  const rotation = options.rotation ?? 0;

  assertInteger(x, -100_000, 100_000, 'qrcode: x');
  assertInteger(y, -100_000, 100_000, 'qrcode: y');
  assertInteger(cellWidth, 1, 10, 'qrcode: cellWidth');
  assertRotation(rotation, 'qrcode: rotation');
  assertNonEmpty(data, 'qrcode: data');
  assertTsplString(data, 'qrcode: data');
  assertInteger(encodeUtf8(data).length, 1, MAX_QR_BYTES[errorCorrection], 'qrcode: data byte length');

  return `QRCODE ${x},${y},${errorCorrection},${cellWidth},A,${rotation},"${data}"`;
}
