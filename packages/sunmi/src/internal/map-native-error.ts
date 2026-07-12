import { SunmiCapabilityError, SunmiConnectionError, SunmiError, SunmiNativeError, SunmiPrintJobError } from '../errors';

/**
 * Native (Kotlin) exceptions cross the JSI boundary as a plain `Error` with only `.message`
 * preserved — Nitro has no channel for a custom exception subclass. Every native call in this
 * package's Kotlin implementation normalizes its failures into a `"SUNMI_<CODE>: message"`
 * prefix before throwing/rejecting (see `android/.../SunmiErrors.kt`); this function is the
 * single place that turns that convention back into the right `@super-printer/sunmi` error
 * class. Every public facade method funnels caught errors through this — it's pure and fully
 * unit-testable without any native code.
 *
 * Any message that doesn't match a known "SUNMI_*" prefix falls back to `SunmiNativeError`.
 */
export function mapNativeError(cause: unknown): never {
  if (cause instanceof SunmiError) {
    throw cause;
  }
  const message = cause instanceof Error ? cause.message : String(cause);

  if (message.startsWith('SUNMI_NOT_CONNECTED')) {
    throw new SunmiConnectionError(message, cause);
  }
  if (message.startsWith('SUNMI_UNSUPPORTED')) {
    throw new SunmiCapabilityError(message, cause);
  }
  if (message.startsWith('SUNMI_JOB_FAILED')) {
    const resultCodeMatch = message.match(/resultCode=(-?\d+)/);
    throw new SunmiPrintJobError(message, resultCodeMatch ? Number(resultCodeMatch[1]) : undefined, cause);
  }

  throw new SunmiNativeError(message, cause);
}
