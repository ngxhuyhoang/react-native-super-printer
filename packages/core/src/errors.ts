export class PrinterError extends Error {
  constructor(
    message: string,
    readonly cause?: unknown,
  ) {
    super(message);
    this.name = 'PrinterError';
  }
}

/** Connecting to, or losing connection with, a transport (socket refused, device out of range, ...). */
export class ConnectionError extends PrinterError {
  constructor(message: string, cause?: unknown) {
    super(message, cause);
    this.name = 'ConnectionError';
  }
}

/**
 * A capability was invoked on a platform that cannot support it — e.g. Bluetooth
 * Classic SPP on iOS, which has no RFCOMM socket API for non-MFi accessories.
 * Thrown synchronously from the JS wrapper before any native call, so failures
 * are immediate and platform-agnostic app code fails predictably.
 */
export class PlatformNotSupportedError extends PrinterError {
  constructor(message: string) {
    super(message);
    this.name = 'PlatformNotSupportedError';
  }
}

/** Writing bytes to an already-open connection failed (socket closed mid-write, GATT write rejected, ...). */
export class WriteError extends PrinterError {
  constructor(message: string, cause?: unknown) {
    super(message, cause);
    this.name = 'WriteError';
  }
}

/** An operation (connect, write) did not complete within its allotted time. */
export class TimeoutError extends PrinterError {
  constructor(message: string) {
    super(message);
    this.name = 'TimeoutError';
  }
}
