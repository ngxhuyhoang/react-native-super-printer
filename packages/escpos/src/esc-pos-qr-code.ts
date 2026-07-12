import { assertInteger, assertNonEmpty } from './internal/assert';
import { encodeUtf8 } from './internal/encode-utf8';
import type { QrCodeOptions, QrErrorCorrection } from './types';

const GS = 0x1d;
const FUNC_B = 0x28; // '('
const K = 0x6b;
const CN = 0x31; // 49 — the fixed "2D symbol" function group used for QR code sub-functions

const ERROR_CORRECTION_CODE: Record<QrErrorCorrection, number> = {
  L: 0x30,
  M: 0x31,
  Q: 0x32,
  H: 0x33,
};

/** QR version-40's theoretical byte-mode data capacity, by error-correction level — the practical
 *  upper bound this function can ever accept for a given `errorCorrection`. (Not the larger
 *  numeric-mode capacity: arbitrary string content forces byte-mode encoding, so numeric-mode's
 *  ceiling never actually applies here.) */
const MAX_QR_BYTES: Record<QrErrorCorrection, number> = {
  L: 2953,
  M: 2331,
  Q: 1663,
  H: 1273,
};

/**
 * The 5-step `GS ( k` (`cn=49`) sequence: select model, set module size, set error correction,
 * store data, print. Data is encoded as UTF-8, and the stored-length header (`pL`/`pH`) is
 * computed from the UTF-8 BYTE length, not `string.length` — multi-byte content (Vietnamese,
 * emoji, ...) would otherwise under-report its length and get truncated by the printer.
 */
export function qrCodeCommand(data: string, options: QrCodeOptions = {}): number[] {
  assertNonEmpty(data, 'qrcode: data');

  const model = options.model ?? 2;
  const moduleSize = options.moduleSize ?? 6;
  const errorCorrection = options.errorCorrection ?? 'M';

  assertInteger(moduleSize, 1, 16, 'qrcode: moduleSize');

  const payload = encodeUtf8(data);
  assertInteger(payload.length, 1, MAX_QR_BYTES[errorCorrection], 'qrcode: data byte length');

  const storeLength = payload.length + 3;
  const pL = storeLength & 0xff;
  const pH = (storeLength >> 8) & 0xff;

  return [
    // select model — n1: 0x31 = Model 1, 0x32 = Model 2; n2 fixed 0x00
    GS,
    FUNC_B,
    K,
    0x04,
    0x00,
    CN,
    0x41,
    model === 1 ? 0x31 : 0x32,
    0x00,
    // module size, dots per module
    GS,
    FUNC_B,
    K,
    0x03,
    0x00,
    CN,
    0x43,
    moduleSize,
    // error correction level
    GS,
    FUNC_B,
    K,
    0x03,
    0x00,
    CN,
    0x45,
    ERROR_CORRECTION_CODE[errorCorrection],
    // store data, m fixed 0x30
    GS,
    FUNC_B,
    K,
    pL,
    pH,
    CN,
    0x50,
    0x30,
    ...payload,
    // print the symbol, m fixed 0x30
    GS,
    FUNC_B,
    K,
    0x03,
    0x00,
    CN,
    0x51,
    0x30,
  ];
}
