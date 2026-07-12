import type { SunmiPrinterModule } from '../SunmiPrinterModule.nitro';

/**
 * `SunmiConnection` and `SunmiPrinter.discover()` both start/stop discovery against the SAME
 * process-wide native singleton (`getSunmiPrinterModule()` caches one module-level HybridObject,
 * and `stopDiscovery()` calls `PrinterSdk.getInstance().destroy()` on the SDK's own singleton).
 * Without this refcount, either consumer's teardown unconditionally destroys that shared
 * singleton, silently killing the OTHER consumer's still-active session.
 *
 * This only fixes premature teardown — it does NOT make the two surfaces usable concurrently:
 * the native `startDiscovery` call itself still registers a single listener per SDK call, so a
 * second consumer's `startDiscovery` while a first is active still replaces the first listener at
 * the native layer. Keyed by module instance (not a bare module-level counter) so independent
 * test doubles in different test files/cases never share state — in production there is only one
 * cached module instance per process, so this is equivalent to a single global counter there.
 */
const sessionRefCounts = new WeakMap<SunmiPrinterModule, number>();

/** Call once, right after a `startDiscovery` call that did not throw. */
export function acquireDiscoverySession(module: SunmiPrinterModule): void {
  sessionRefCounts.set(module, (sessionRefCounts.get(module) ?? 0) + 1);
}

/** Call once per matching `acquireDiscoverySession` — only calls `stopDiscovery()` once every
 *  acquired session has been released. */
export function releaseDiscoverySession(module: SunmiPrinterModule): void {
  const count = sessionRefCounts.get(module) ?? 0;
  if (count <= 1) {
    sessionRefCounts.delete(module);
    module.stopDiscovery();
  } else {
    sessionRefCounts.set(module, count - 1);
  }
}
