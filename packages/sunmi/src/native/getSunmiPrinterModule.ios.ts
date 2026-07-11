import { PlatformNotSupportedError } from '@super-printer/core';
import type { SunmiPrinterModule } from '../SunmiPrinterModule.nitro';

/**
 * Sunmi's PrinterX SDK is Android-only (Sunmi manufactures Android POS hardware; there is no
 * iOS counterpart) — this file is the entire iOS story for this package. Metro resolves this
 * file over the shared fallback (`getSunmiPrinterModule.ts`) automatically on iOS, so every
 * public entry point (`SunmiConnection.connect()`, `new SunmiPrinter()`,
 * `SunmiPrinterDiscovery.start()`) throws synchronously here, before any native call — matching
 * `@super-printer/core`'s documented `PlatformNotSupportedError` contract, and the same pattern
 * `@super-printer/bluetooth-classic`'s iOS stub uses.
 */
export function getSunmiPrinterModule(): SunmiPrinterModule {
  throw new PlatformNotSupportedError(
    '@super-printer/sunmi is Android-only — Sunmi PrinterX SDK has no iOS counterpart.',
  );
}
