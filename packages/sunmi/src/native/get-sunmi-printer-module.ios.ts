import { SunmiPlatformNotSupportedError } from '../errors';
import type { SunmiPrinterModule } from '../sunmi-printer-module.nitro';

/**
 * Sunmi's PrinterX SDK is Android-only (Sunmi manufactures Android POS hardware; there is no
 * iOS counterpart) — this file is the entire iOS story for this package. Metro resolves this
 * file over the shared fallback (`get-sunmi-printer-module.ts`) automatically on iOS, so every
 * public entry point that acquires the native module (`SunmiPrinter.discover()` and every other
 * `SunmiPrinter` static) throws synchronously here, before any native call — the same
 * `PlatformNotSupportedError`-style pattern `@super-printer/bluetooth-classic`'s iOS stub uses.
 */
export function getSunmiPrinterModule(): SunmiPrinterModule {
  throw new SunmiPlatformNotSupportedError(
    '@super-printer/sunmi is Android-only — Sunmi PrinterX SDK has no iOS counterpart.',
  );
}
