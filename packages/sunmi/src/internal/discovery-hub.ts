import { SunmiConnectionError, SunmiPlatformNotSupportedError } from '../errors';
import type { SunmiPrinter } from '../sunmi-printer';
import type { SunmiPrinterHandle } from '../sunmi-printer-handle.nitro';
import type { SunmiPrinterModule } from '../sunmi-printer-module.nitro';
import type { Unsubscribe } from '../types';

/**
 * The single native discovery listener, fanned out to any number of JS subscribers.
 *
 * WHY THIS EXISTS (the whole reason, and it is not an abstraction for its own sake): the Sunmi SDK
 * stores exactly ONE listener, in ONE field, and silently overwrites it. From the decompiled
 * `com.sunmi:printerx:1.0.20`:
 *
 *     private PrinterSdk$PrinterListen printerListen;   // singular
 *     // PrinterSdk.getPrinter(context, listen):
 *     //   14: getfield  printerListen   // the one we already have
 *     //   17: if_acmpeq 25              // same reference? leave it alone
 *     //   22: putfield  printerListen   // different reference? OVERWRITE it
 *
 * `SunmiPrinterModuleImpl.startDiscovery` hands the SDK a *fresh* anonymous `PrinterListen` on every
 * call, so a second `startDiscovery` permanently and invisibly kills the first caller's callbacks —
 * they simply never fire again, with no error anywhere. A plain refcount (what this module replaces)
 * does not help: it only defers `stopDiscovery`, it does not stop the second registration.
 *
 * So: `module.startDiscovery` is called AT MOST ONCE per module instance, ever, and everything that
 * wants discovery — `SunmiPrinter.discover`, `SunmiPrinter.getDefaultPrinter`, the hooks — subscribes
 * here instead.
 *
 * Keyed by module instance rather than a bare module-level variable so independent test doubles in
 * different test files/cases never share state. In production `getSunmiPrinterModule()` caches one
 * HybridObject per process, so this is equivalent to a single global.
 *
 * INVARIANT: a hub present in this map has live native discovery running. `startHub` rolls the entry
 * back out on failure, and `teardown` removes it, so there is no "half-started" state to check for.
 */
const hubs = new WeakMap<SunmiPrinterModule, HubState>();

export interface DiscoverySubscriber {
  onDefaultPrinter?: (printer: SunmiPrinter) => void;
  onPrinters?: (printers: SunmiPrinter[]) => void;
}

/** The stored form of a `DiscoverySubscriber`: same shape, but the properties are always present (and
 *  may hold `undefined`), which is what lets us copy a caller's optional handlers into it under
 *  `exactOptionalPropertyTypes`. */
interface Subscription {
  onDefaultPrinter: ((printer: SunmiPrinter) => void) | undefined;
  onPrinters: ((printers: SunmiPrinter[]) => void) | undefined;
}

interface HubState {
  readonly module: SunmiPrinterModule;
  /** Injected by `sunmi-printer.ts`. The public class imports this internal module, so importing the
   *  class back here for a `new SunmiPrinter(...)` would be a runtime import cycle. */
  readonly createPrinter: (handle: SunmiPrinterHandle) => SunmiPrinter;
  readonly subscribers: Set<Subscription>;
  /** Rejecters for in-flight `getDefaultPrinter()` calls, so `shutdown()` settles them at once
   *  instead of leaving them to time out against a binding that no longer exists. */
  readonly shutdownWaiters: Set<(error: Error) => void>;
  /** Set by `getDefaultPrinter()`, cleared only by `teardown()`. Pins the binding open: releasing it
   *  would call `PrinterSdk.destroy()` and kill the printer it just handed the caller. */
  keepalive: boolean;
  /**
   * The latest printers the SDK pushed. Written unconditionally, so a subscriber that arrives after
   * the bind completed can be replayed rather than waiting forever for a callback that already fired.
   *
   * Every push builds a FRESH wrapper, and these cells always hold the newest one. Do NOT "optimise"
   * that by caching wrappers per `printerId` to keep React identity stable across pushes: a re-push
   * means the SDK re-bound to the print service, and the older handle is DEAD. From the decompiled
   * `PrinterSdk$Printer`, `lineApi()` — and every sibling — builds its impl around the service binder
   * that is current *at that moment* (`new InLineImpl(sdk.innerImpl)`) and then caches it on that
   * `Printer` forever; after a reconnect `sdk.innerImpl` holds a new binder, but that cached impl
   * still holds the old, dead one. Handing back a cached wrapper would keep the app printing into a
   * dead binder while the live handle the SDK just gave us was thrown away.
   */
  lastDefault: SunmiPrinter | undefined;
  lastPrinters: SunmiPrinter[] | undefined;
}

/** Get the running hub for this module, starting native discovery if this is the first caller. May
 *  throw synchronously — `SunmiPlatformNotSupportedError` on iOS, or a `SdkException` mapped by the
 *  native side when the print service is missing entirely. */
export function startHub(
  module: SunmiPrinterModule,
  createPrinter: (handle: SunmiPrinterHandle) => SunmiPrinter,
): HubState {
  if (module == null) {
    // `WeakMap.set(undefined, …)` throws an opaque TypeError. Only reachable from a test that forgot
    // to `mockReturnValue` the module accessor, but an opaque failure there costs an hour.
    throw new SunmiPlatformNotSupportedError('@super-printer/sunmi: no native Sunmi module on this platform.');
  }

  const existing = hubs.get(module);
  if (existing) return existing;

  const hub: HubState = {
    module,
    createPrinter,
    subscribers: new Set(),
    shutdownWaiters: new Set(),
    keepalive: false,
    lastDefault: undefined,
    lastPrinters: undefined,
  };

  // Registered BEFORE startDiscovery: the SDK invokes both callbacks synchronously from inside that
  // call on the warm path, and they must find the hub already in place.
  hubs.set(module, hub);
  try {
    module.startDiscovery(
      handle => {
        hub.lastDefault = hub.createPrinter(handle);
        // Copy the set: a subscriber may unsubscribe from inside its own callback.
        for (const subscriber of [...hub.subscribers]) subscriber.onDefaultPrinter?.(hub.lastDefault);
      },
      handles => {
        hub.lastPrinters = handles.map(handle => hub.createPrinter(handle));
        for (const subscriber of [...hub.subscribers]) subscriber.onPrinters?.(hub.lastPrinters);
      },
    );
  } catch (cause) {
    hubs.delete(module); // Full rollback — never leave a hub behind that isn't actually listening.
    throw cause;
  }

  return hub;
}

export function subscribe(hub: HubState, handlers: DiscoverySubscriber): Unsubscribe {
  // A fresh identity per call, so two subscribers that happen to pass the same handlers object don't
  // collapse into one Set entry (and then unsubscribe each other).
  const subscriber: Subscription = {
    onDefaultPrinter: handlers.onDefaultPrinter,
    onPrinters: handlers.onPrinters,
  };
  hub.subscribers.add(subscriber);

  if (hub.lastDefault) subscriber.onDefaultPrinter?.(hub.lastDefault);
  if (hub.lastPrinters) subscriber.onPrinters?.(hub.lastPrinters);

  let released = false;
  return () => {
    if (released) return; // Idempotent: a double-unsubscribe must not tear down someone else's session.
    released = true;
    if (hubs.get(hub.module) !== hub) return; // Our hub is already gone (shutdown()); nothing to release.

    hub.subscribers.delete(subscriber);
    if (hub.subscribers.size === 0 && !hub.keepalive) teardown(hub.module);
  };
}

export function markKeepalive(hub: HubState): void {
  hub.keepalive = true;
}

export function peekDefault(hub: HubState): SunmiPrinter | undefined {
  return hub.lastDefault;
}

export function peekPrinters(hub: HubState): SunmiPrinter[] {
  return hub.lastPrinters ?? [];
}

/** Registers a rejecter to be called if `teardown` runs first. Returns an unregister function. */
export function onShutdown(hub: HubState, reject: (error: Error) => void): Unsubscribe {
  hub.shutdownWaiters.add(reject);
  return () => {
    hub.shutdownWaiters.delete(reject);
  };
}

/** Drops every subscriber, settles every in-flight waiter, and releases the SDK binding
 *  (`PrinterSdk.destroy()`). Every `SunmiPrinter` handed out so far is dead afterwards. */
export function teardown(module: SunmiPrinterModule): void {
  const hub = hubs.get(module);
  if (!hub) return;

  // Delete first: the unsubscribe closures above key their staleness check on this map, so once the
  // hub is out, a late unsubscribe from a subscriber we're about to drop can't re-enter teardown.
  hubs.delete(module);

  const waiters = [...hub.shutdownWaiters];
  hub.subscribers.clear();
  hub.shutdownWaiters.clear();
  hub.lastDefault = undefined;
  hub.lastPrinters = undefined;

  // Before stopDiscovery, so a throw from the native side still leaves no promise hanging forever.
  for (const reject of waiters) {
    reject(
      new SunmiConnectionError(
        'SunmiPrinter.shutdown() was called while SunmiPrinter.getDefaultPrinter() was still waiting for the print service.',
      ),
    );
  }

  module.stopDiscovery();
}
