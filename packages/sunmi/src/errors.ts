import { PrinterError } from '@super-printer/core';

/**
 * A Sunmi API was called that the currently-bound printer/hardware doesn't support (e.g.
 * `sendTsplCommand` on a non-label device, LCD methods on hardware without a customer display,
 * `setSpeed` outside financial devices). The real SDK throws `SdkException("Unsupported
 * function")`/`SdkException("Unsupported printer info")` for these — this wraps that.
 */
export class SunmiCapabilityError extends PrinterError {
  constructor(message: string, cause?: unknown) {
    super(message, cause);
    this.name = 'SunmiCapabilityError';
  }
}

/** A print job (`printTrans`/`printCanvas`/`printFile`/`openCashDrawer`) completed with the
 *  native `PrintResult.resultCode < 0`. */
export class SunmiPrintJobError extends PrinterError {
  constructor(
    message: string,
    readonly resultCode?: number,
    cause?: unknown,
  ) {
    super(message, cause);
    this.name = 'SunmiPrintJobError';
  }
}

/** Catch-all for any other native failure this package can't classify more specifically. */
export class SunmiNativeError extends PrinterError {
  constructor(message: string, cause?: unknown) {
    super(message, cause);
    this.name = 'SunmiNativeError';
  }
}
