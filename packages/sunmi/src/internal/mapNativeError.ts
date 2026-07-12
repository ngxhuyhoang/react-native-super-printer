import {
  SunmiCapabilityError,
  SunmiConnectionError,
  SunmiError,
  SunmiNativeError,
  SunmiPrintJobError,
  SunmiWriteError,
} from '../errors';

/**
 * Native (Kotlin) exceptions cross the JSI boundary as a plain `Error` with only `.message`
 * preserved — Nitro has no channel for a custom exception subclass. Every native call in this
 * package's Kotlin implementation normalizes its failures into a `"SUNMI_<CODE>: message"`
 * prefix before throwing/rejecting (see `android/.../SunmiErrors.kt`); this function is the
 * single place that turns that convention back into the right `@super-printer/sunmi` error
 * class. Every public facade method funnels caught errors through this — it's pure and fully
 * unit-testable without any native code.
 *
 * `context` only affects the fallback used when the message doesn't match a known "SUNMI_*"
 * prefix — `'connect'` falls back to `SunmiConnectionError`, `'write'` falls back to
 * `SunmiWriteError`, everything else falls back to the more general `SunmiNativeError`.
 */
export function mapNativeError(cause: unknown, context: 'connect' | 'write' | 'operation' = 'operation'): never {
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

  if (context === 'connect') {
    throw new SunmiConnectionError(message, cause);
  }
  if (context === 'write') {
    throw new SunmiWriteError(message, cause);
  }
  throw new SunmiNativeError(message, cause);
}
