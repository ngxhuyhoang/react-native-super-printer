import { assertInteger, assertKnownKey, assertNumber, assertPattern } from './internal/assert';
import type { Rotation, TextOptions } from './types';

const ROTATIONS: readonly Rotation[] = [0, 90, 180, 270];

/** Membership check against TSPL's discrete rotation values — a stray numeric value like `45`
 *  would otherwise silently produce a subtly-wrong (not obviously-invalid) command instead of a
 *  clear error. Shared by `text()`, `barcode()`, and `qrcode()`. */
export function assertRotation(value: number, label: string): asserts value is Rotation {
  if (!ROTATIONS.includes(value as Rotation)) {
    throw new RangeError(`${label} must be one of 0, 90, 180, 270 (got ${value}).`);
  }
}

/** TSPL has no length-prefixed framing for TEXT/BARCODE/QRCODE content (unlike, say, ESC/POS's
 *  QR command, which declares a byte-count header before the payload) — content is delimited
 *  purely by the closing `"`, so an embedded quote or newline would silently corrupt the command
 *  with no fallback. Shared by `text()`, `barcode()`, and `qrcode()`. */
export function assertTsplString(value: string, label: string): void {
  assertPattern(value, /^[^"\r\n]*$/, label, 'must not contain a double-quote, CR, or LF character');
}

const ALIGNMENT_CODE: Record<NonNullable<TextOptions['alignment']>, number> = {
  left: 1,
  center: 2,
  right: 3,
};

export function sizeCommand(widthMm: number, heightMm: number): string {
  assertNumber(widthMm, 0.1, 1000, 'size: widthMm');
  assertNumber(heightMm, 0.1, 1000, 'size: heightMm');
  return `SIZE ${widthMm} mm,${heightMm} mm`;
}

export function gapCommand(gapMm: number, offsetMm: number): string {
  assertNumber(gapMm, 0, 100, 'gap: gapMm');
  assertNumber(offsetMm, -100, 100, 'gap: offsetMm');
  return `GAP ${gapMm} mm,${offsetMm} mm`;
}

export function blackMarkCommand(heightMm: number, offsetMm: number): string {
  assertNumber(heightMm, 0, 100, 'blackMark: heightMm');
  assertNumber(offsetMm, -100, 100, 'blackMark: offsetMm');
  return `BLINE ${heightMm} mm,${offsetMm} mm`;
}

export function clsCommand(): string {
  return 'CLS';
}

export function directionCommand(direction: 0 | 1, mirror?: boolean): string {
  if (mirror === undefined) {
    return `DIRECTION ${direction}`;
  }
  return `DIRECTION ${direction},${mirror ? 1 : 0}`;
}

export function referenceCommand(x: number, y: number): string {
  assertInteger(x, -100_000, 100_000, 'reference: x');
  assertInteger(y, -100_000, 100_000, 'reference: y');
  return `REFERENCE ${x},${y}`;
}

export function offsetCommand(mm: number): string {
  assertNumber(mm, -50, 50, 'offset: mm');
  return `OFFSET ${mm} mm`;
}

export function densityCommand(level: number): string {
  assertInteger(level, 0, 15, 'density: level');
  return `DENSITY ${level}`;
}

export function speedCommand(inchesPerSecond: number): string {
  assertNumber(inchesPerSecond, 0.5, 12, 'speed: inchesPerSecond');
  return `SPEED ${inchesPerSecond}`;
}

export function textCommand(x: number, y: number, content: string, options: TextOptions = {}): string {
  const font = options.font ?? '1';
  const rotation = options.rotation ?? 0;
  const xMultiplier = options.xMultiplier ?? 1;
  const yMultiplier = options.yMultiplier ?? 1;

  assertInteger(x, -100_000, 100_000, 'text: x');
  assertInteger(y, -100_000, 100_000, 'text: y');
  assertRotation(rotation, 'text: rotation');
  assertInteger(xMultiplier, 1, 10, 'text: xMultiplier');
  assertInteger(yMultiplier, 1, 10, 'text: yMultiplier');
  assertTsplString(content, 'text: content');
  if (options.alignment !== undefined) {
    assertKnownKey(options.alignment, ALIGNMENT_CODE, 'text: alignment');
  }

  const alignmentField = options.alignment ? `,${ALIGNMENT_CODE[options.alignment]}` : '';
  return `TEXT ${x},${y},"${font}",${rotation},${xMultiplier},${yMultiplier}${alignmentField},"${content}"`;
}

export function printCommand(labels: number, copies: number): string {
  assertInteger(labels, 1, 65535, 'print: labels');
  assertInteger(copies, 1, 65535, 'print: copies');
  return `PRINT ${labels},${copies}`;
}
