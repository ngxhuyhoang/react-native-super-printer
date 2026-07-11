import { PrinterError } from '@super-printer/core';

/** Catch-all for a native TCP failure this package can't classify against `core`'s
 *  `ConnectionError`/`WriteError`/`TimeoutError` hierarchy (e.g. `TCP_NATIVE`, an invalid port). */
export class TcpNativeError extends PrinterError {
  constructor(message: string, cause?: unknown) {
    super(message, cause);
    this.name = 'TcpNativeError';
  }
}
