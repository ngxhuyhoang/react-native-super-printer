import { PrinterError } from '@super-printer/core';

/**
 * The given resource could not be prepared for printing — an invalid/unopenable URI, or a
 * PDF/image that couldn't be decoded/rendered by the OS print pipeline.
 */
export class SystemPrintResourceError extends PrinterError {
  constructor(message: string, cause?: unknown) {
    super(message, cause);
    this.name = 'SystemPrintResourceError';
  }
}

/**
 * The OS print UI could not be presented for a reason unrelated to the input resource — most
 * commonly no current window (iOS) / activity (Android) to present from.
 */
export class SystemPrintPresentationError extends PrinterError {
  constructor(message: string, cause?: unknown) {
    super(message, cause);
    this.name = 'SystemPrintPresentationError';
  }
}

/** Catch-all for any other native failure this package can't classify more specifically. */
export class SystemPrintError extends PrinterError {
  constructor(message: string, cause?: unknown) {
    super(message, cause);
    this.name = 'SystemPrintError';
  }
}
