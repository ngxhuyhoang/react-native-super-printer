export class SunmiError extends Error {
  constructor(message: string, readonly cause?: unknown) {
    super(message);
    this.name = 'SunmiError';
  }
}

/** Not connected / discovery-session lifecycle failure, including a discovery timeout — Sunmi has
 *  no native timeout signal to distinguish from a generic connect failure (the SDK documents no
 *  timeout for getPrinter), so this is intentionally one class, not two. */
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

/** Writing to an already-bound printer failed. The only channel that surfaces a dead AIDL binder —
 *  onDisconnect never fires unsolicited in this SDK, so app code should treat this as "possibly
 *  disconnected" and consider calling disconnect()/connect() again. */
export class SunmiWriteError extends SunmiError {
  constructor(message: string, cause?: unknown) {
    super(message, cause);
    this.name = 'SunmiWriteError';
  }
}

/** Catch-all for any other native failure this package can't classify more specifically. */
export class SunmiNativeError extends SunmiError {
  constructor(message: string, cause?: unknown) {
    super(message, cause);
    this.name = 'SunmiNativeError';
  }
}
