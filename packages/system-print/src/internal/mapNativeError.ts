import { PrinterError } from '@super-printer/core';
import { SystemPrintError, SystemPrintPresentationError, SystemPrintResourceError } from '../errors';

/**
 * Native (Swift/Kotlin) exceptions cross the JSI boundary as a plain `Error` with only
 * `.message` preserved. Every native call in this package normalizes its failures into a
 * `"SYSPRINT_<CODE>: message"` prefix before rejecting (see `android/.../SystemPrintErrors.kt`
 * and `ios/SystemPrintErrors.swift`); this function is the single place that turns that
 * convention back into the right `@super-printer/system-print` error class. Every public facade
 * method funnels caught errors through this — it's pure and fully unit-testable without any
 * native code.
 */
export function mapNativeError(cause: unknown): never {
  if (cause instanceof PrinterError) {
    throw cause;
  }
  const message = cause instanceof Error ? cause.message : String(cause);

  if (
    message.startsWith('SYSPRINT_UNREADABLE_CONTENT') ||
    message.startsWith('SYSPRINT_FILE_NOT_FOUND') ||
    message.startsWith('SYSPRINT_INVALID_URI')
  ) {
    throw new SystemPrintResourceError(message, cause);
  }
  if (
    message.startsWith('SYSPRINT_NO_ACTIVITY') ||
    message.startsWith('SYSPRINT_NO_VIEW_CONTROLLER') ||
    message.startsWith('SYSPRINT_PRESENT_FAILED')
  ) {
    throw new SystemPrintPresentationError(message, cause);
  }

  throw new SystemPrintError(message, cause);
}
