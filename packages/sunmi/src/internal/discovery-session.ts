import type { SunmiPrinterModule } from '../sunmi-printer-module.nitro';

/**
 * Every `SunmiPrinter.discover()` call starts/stops discovery against the SAME process-wide
 * native singleton (`getSunmiPrinterModule()` caches one module-level HybridObject, and
 * `stopDiscovery()` calls `PrinterSdk.getInstance().destroy()` on the SDK's own singleton). Two
 * independent `discover()` callers are a legitimate use case (e.g. two components each calling
 * `useSunmiPrinterDiscovery()`) — without this refcount, whichever one unsubscribes first
 * unconditionally destroys that shared singleton, silently killing the OTHER caller's still-active
 * session.
 *
 * This only fixes premature teardown — it does NOT make concurrent callers see independent
 * results: the native `startDiscovery` call itself still registers a single listener per SDK
 * call, so a second caller's `startDiscovery` while a first is active still replaces the first
 * listener at the native layer. Keyed by module instance (not a bare module-level counter) so
 * independent test doubles in different test files/cases never share state — in production there
 * is only one cached module instance per process, so this is equivalent to a single global
 * counter there.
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
