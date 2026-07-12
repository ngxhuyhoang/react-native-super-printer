/** Local base for every error this package throws. */
export class SystemPrintError extends Error {
  constructor(message: string, readonly cause?: unknown) {
    super(message);
    this.name = 'SystemPrintError';
  }
}

/**
 * The given resource could not be prepared for printing — an invalid/unopenable URI, or a
 * PDF/image that couldn't be decoded/rendered by the OS print pipeline.
 */
export class SystemPrintResourceError extends SystemPrintError {
  constructor(message: string, cause?: unknown) {
    super(message, cause);
    this.name = 'SystemPrintResourceError';
  }
}

/**
 * The OS print UI could not be presented for a reason unrelated to the input resource — most
 * commonly no current window (iOS) / activity (Android) to present from.
 */
export class SystemPrintPresentationError extends SystemPrintError {
  constructor(message: string, cause?: unknown) {
    super(message, cause);
    this.name = 'SystemPrintPresentationError';
  }
}

/** Catch-all for any other native failure this package can't classify more specifically. Renamed
 *  from SystemPrintError (now the base class above) — a real semantic change, not just a rename:
 *  `instanceof SystemPrintError` now also matches SystemPrintResourceError/SystemPrintPresentationError. */
export class SystemPrintNativeError extends SystemPrintError {
  constructor(message: string, cause?: unknown) {
    super(message, cause);
    this.name = 'SystemPrintNativeError';
  }
}
