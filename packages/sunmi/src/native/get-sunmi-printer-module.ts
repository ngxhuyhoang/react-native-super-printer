import type { SunmiPrinterModule } from '../sunmi-printer-module.nitro';

/**
 * Shared fallback — resolved by plain `tsc`/`ts-jest` module resolution (which has no concept
 * of Metro's `.ios.ts`/`.android.ts` platform-extension resolution). In a real bundled app,
 * Metro always prefers the platform-specific sibling file over this one, so this should never
 * actually run there; it exists so this package's own typecheck/test scripts have something to
 * resolve `./native/get-sunmi-printer-module` to.
 */
export function getSunmiPrinterModule(): SunmiPrinterModule {
  throw new Error('@super-printer/sunmi: no platform implementation was resolved for getSunmiPrinterModule().');
}
