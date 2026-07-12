import { SunmiPlatformNotSupportedError } from '../errors';
import type { SunmiPrinterModule } from '../SunmiPrinterModule.nitro';

/**
 * Sunmi's PrinterX SDK is Android-only (Sunmi manufactures Android POS hardware; there is no
 * iOS counterpart) — this file is the entire iOS story for this package. Metro resolves this
 * file over the shared fallback (`getSunmiPrinterModule.ts`) automatically on iOS, so every
 * public entry point (`SunmiConnection.connect()`, `new SunmiPrinter()`,
 * `SunmiPrinter.discover()`) throws synchronously here, before any native call — the same
 * `PlatformNotSupportedError`-style pattern `@super-printer/bluetooth-classic`'s iOS stub uses.
 */
export function getSunmiPrinterModule(): SunmiPrinterModule {
  throw new SunmiPlatformNotSupportedError(
    '@super-printer/sunmi is Android-only — Sunmi PrinterX SDK has no iOS counterpart.',
  );
}
