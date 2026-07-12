import type { SystemPrintModule } from '../system-print-module.nitro';

/**
 * Shared fallback — resolved by plain `tsc`/`ts-jest` module resolution (which has no concept
 * of Metro's `.ios.ts`/`.android.ts` platform-extension resolution). In a real bundled app,
 * Metro always prefers the platform-specific sibling file over this one, so this should never
 * actually run there; it exists so this package's own typecheck/test scripts have something to
 * resolve `./native/get-system-print-module` to. Unlike `@super-printer/sunmi`'s iOS stub, there is
 * no legitimate "this platform is unsupported" case for system-print — both `.ios.ts` and
 * `.android.ts` are real implementations — so this throws a plain `Error`, not
 * `PlatformNotSupportedError`.
 */
export function getSystemPrintModule(): SystemPrintModule {
  throw new Error('@super-printer/system-print: no platform implementation was resolved for getSystemPrintModule().');
}
