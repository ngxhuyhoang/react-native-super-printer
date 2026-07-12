export class SunmiError extends Error {
  constructor(message: string, readonly cause?: unknown) {
    super(message);
    this.name = 'SunmiError';
  }
}

/** The printer's underlying Android binder connection is dead — surfaces from any `SunmiPrinter`
 *  instance method call once the native side reports `SUNMI_NOT_CONNECTED`. There is no
 *  unsolicited "connection lost" signal in this SDK (see `SunmiPrinter.discover`'s doc comment),
 *  so app code only learns about this from a failed call, not a proactive event. */
export class SunmiConnectionError extends SunmiError {
  constructor(message: string, cause?: unknown) {
    super(message, cause);
    this.name = 'SunmiConnectionError';
  }
}

/** Sunmi is Android-only; thrown synchronously from the iOS stub before any native call. */
export class SunmiPlatformNotSupportedError extends SunmiError {
  constructor(message: string) {
    super(message);
    this.name = 'SunmiPlatformNotSupportedError';
  }
}

/**
 * A Sunmi API was called that the currently-bound printer/hardware doesn't support (e.g.
 * `sendTsplCommand` on a non-label device, LCD methods on hardware without a customer display,
 * `setSpeed` outside financial devices). The real SDK throws `SdkException("Unsupported
 * function")`/`SdkException("Unsupported printer info")` for these — this wraps that.
 */
export class SunmiCapabilityError extends SunmiError {
  constructor(message: string, cause?: unknown) {
    super(message, cause);
    this.name = 'SunmiCapabilityError';
  }
}

/** A print job (`printTrans`/`printCanvas`/`printFile`/`openCashDrawer`) completed with the
 *  native `PrintResult.resultCode < 0`. */
export class SunmiPrintJobError extends SunmiError {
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
export class SunmiNativeError extends SunmiError {
  constructor(message: string, cause?: unknown) {
    super(message, cause);
    this.name = 'SunmiNativeError';
  }
}
