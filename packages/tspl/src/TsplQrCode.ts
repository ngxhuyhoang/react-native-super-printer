import { assertInteger, assertNonEmpty } from './internal/assert';
import { encodeUtf8 } from './internal/encodeUtf8';
import { assertRotation, assertTsplString } from './TsplCommands';
import type { QrCodeOptions } from './types';

/** QR version-40's theoretical byte-mode data capacity — the practical upper bound this function
 *  can ever accept, regardless of module size / error correction level chosen. Same
 *  protocol-agnostic constant `@super-printer/escpos`'s QR command uses. */
const MAX_QR_BYTES = 7089;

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
  assertInteger(encodeUtf8(data).length, 1, MAX_QR_BYTES, 'qrcode: data byte length');

  return `QRCODE ${x},${y},${errorCorrection},${cellWidth},A,${rotation},"${data}"`;
}
