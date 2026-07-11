/** Every validation failure in this package is a plain `RangeError` — there's no I/O/connection
 *  concept here to justify a `PrinterError`-derived class (see `@super-printer/core`), and
 *  `@super-printer/sunmi` already sets the precedent of plain `RangeError` for this kind of
 *  client-side argument validation. Same convention as `@super-printer/escpos`. */

export function assertInteger(value: number, min: number, max: number, label: string): void {
  if (!Number.isInteger(value) || value < min || value > max) {
    throw new RangeError(`${label} must be an integer between ${min} and ${max} (got ${value}).`);
  }
}

/** Like `assertInteger`, but for TSPL's non-integer parameters (`SIZE`/`GAP`/`OFFSET`/`SPEED` all
 *  accept fractional millimeter/speed values — unlike ESC/POS, whose byte parameters are always
 *  integers 0-255). */
export function assertNumber(value: number, min: number, max: number, label: string): void {
  if (!Number.isFinite(value) || value < min || value > max) {
    throw new RangeError(`${label} must be a number between ${min} and ${max} (got ${value}).`);
  }
}

export function assertPattern(value: string, pattern: RegExp, label: string, description: string): void {
  if (!pattern.test(value)) {
    throw new RangeError(`${label}: ${description} (got ${JSON.stringify(value)}).`);
  }
}

export function assertNonEmpty(value: string, label: string): void {
  if (value.length === 0) {
    throw new RangeError(`${label} must not be empty.`);
  }
}

/** Guards a `Record<K, V>` lookup against an out-of-union key (reachable via an untyped/`as any`
 *  caller) — without this, indexing with an unknown key silently splices `undefined` into the
 *  output instead of throwing a clear error. */
export function assertKnownKey<T extends string>(value: T, table: Record<T, unknown>, label: string): void {
  if (!(value in table)) {
    throw new RangeError(`${label} has an unsupported value (got ${JSON.stringify(value)}).`);
  }
}
