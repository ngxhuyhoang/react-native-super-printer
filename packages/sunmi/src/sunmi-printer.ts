import { SunmiConnectionError, SunmiPlatformNotSupportedError } from './errors';
import {
  markKeepalive,
  onShutdown,
  peekDefault,
  peekPrinters,
  startHub,
  subscribe,
  teardown,
} from './internal/discovery-hub';
import { mapNativeError } from './internal/map-native-error';
import { resolveImageBytes } from './internal/resolve-image-bytes';
import { getSunmiPrinterModule } from './native/get-sunmi-printer-module';
import type { SunmiPrinterHandle } from './sunmi-printer-handle.nitro';
import type {
  SunmiAccessoryInfoKey,
  SunmiAreaStyle,
  SunmiBarcodeStyle,
  SunmiBitmapStyle,
  SunmiCanvasStyle,
  SunmiColumnTextStyle,
  SunmiDensity,
  SunmiDividingLineStyle,
  SunmiFileStyle,
  SunmiFontType,
  SunmiLcdCommand,
  SunmiLineStyle,
  SunmiPrinterInfoKey,
  SunmiPrinterStatus,
  SunmiQrStyle,
  SunmiSettingItem,
  SunmiSpeed,
  SunmiTextStyle,
  Unsubscribe,
} from './types';

export interface SunmiDiscoveryHandlers {
  /**
   * Fires once the print service is bound, with the device's built-in printer. This is a *readiness*
   * signal, not a change-of-default signal: the SDK derives the default printer's id from
   * `ro.sunmi.serial`, a boot-immutable system property, and its settings UI has no "choose a
   * different default" screen. It can fire again — the SDK re-pushes the same printer whenever its
   * readiness poll restarts — but always for that same built-in printer.
   */
  onDefaultPrinter?: (printer: SunmiPrinter) => void;
  /**
   * Fires with every printer currently integrated on the device (built-in + user-added). Unlike
   * `onDefaultPrinter`, this genuinely does change over time, as the user adds, removes, or
   * reconfigures LAN/Bluetooth/USB printers under Settings > SunmiPrinter.
   *
   * The built-in printer appears here under a *different* id than the one `onDefaultPrinter` reports
   * (`SI_<serial>` vs `Sunmi_<serial>`) — these are two distinct routes to the same hardware, so
   * don't try to match them up by id.
   */
  onPrinters?: (printers: SunmiPrinter[]) => void;
}

export interface SunmiGetDefaultPrinterOptions {
  /**
   * How long to wait for the print service to report the default printer before rejecting with
   * `SunmiConnectionError`. Must be a finite number greater than 0. Defaults to 5000.
   */
  timeoutMs?: number;
}

const DEFAULT_DISCOVERY_TIMEOUT_MS = 5_000;

/** Injected into the discovery hub, which can't import this class back without a runtime cycle.
 *  A function declaration (not a `const`) so it's hoisted above the class that references it. */
function createPrinter(handle: SunmiPrinterHandle): SunmiPrinter {
  return new SunmiPrinter(handle);
}

/** Deliberately does not say "check the print service is installed": a *missing* print service makes
 *  the SDK throw synchronously out of `startHub`, so it can never reach a timeout. Reaching here means
 *  the service is there but hasn't answered yet. */
function timeoutMessage(printerCount: number, timeoutMs: number): string {
  return (
    `SunmiPrinter.getDefaultPrinter: the print service did not report a default printer within ${timeoutMs}ms ` +
    `(it reported ${printerCount} printer(s) so far). The bind may still be in progress — retrying is free, and ` +
    `resolves as soon as it lands, because discovery keeps running. If the print service is wedged, call ` +
    `SunmiPrinter.shutdown() and retry.`
  );
}

/**
 * Ergonomic wrapper over one bound `SunmiPrinterHandle` (obtained via `SunmiPrinter.getDefaultPrinter`
 * or `SunmiPrinter.discover`). This exposes the full Sunmi-exclusive surface (line/canvas/label
 * printing, file printing, status, cash drawer, and LCD).
 *
 * `SunmiPrinter` serves double duty: its static side finds printers (`getDefaultPrinter` for the
 * built-in one, `discover` for all of them, plus device-wide settings like `setDensity`/`setFontType`
 * and the `shutdown` escape hatch), while its instance side represents one bound printer.
 *
 * Method names drop the underlying SDK's `xxxApi()` namespacing (`printer.printText(...)`, not
 * `printer.lineApi().printText(...)`) for call-site ergonomics — the HybridObject interface
 * names underneath keep the `Api` suffix for uniqueness/stack-trace clarity instead.
 */
export class SunmiPrinter {
  constructor(private readonly handle: SunmiPrinterHandle) {}

  // --- Discovery & device settings (static) ---------------------------------------------

  /**
   * Watches the printers on this device. Use this when you need the full list, or want to react to
   * printers being added and removed. For the common case — "just give me the built-in printer" —
   * `getDefaultPrinter()` is one line and does the waiting for you.
   *
   * Discovery keeps running until every subscriber has unsubscribed (and no `getDefaultPrinter()`
   * call is holding it open). Both handlers may fire more than once; see `SunmiDiscoveryHandlers`
   * for what each one actually means.
   */
  static discover(handlers: SunmiDiscoveryHandlers): Unsubscribe {
    return subscribe(startHub(getSunmiPrinterModule(), createPrinter), handlers);
  }

  /**
   * The device's built-in printer, in one await. Starts discovery if it isn't already running, and
   * resolves as soon as the print service reports a printer — so unlike libraries that fire the SDK
   * bind at import time and let your first print race it, there is no window where printing fails
   * with "no printer found".
   *
   * Call it whenever you need the printer, including on every print — after the first call it resolves
   * immediately, from cache. Prefer that to stashing the result in a long-lived variable: if the print
   * service restarts, the SDK hands out a fresh printer and the one you stashed is dead (its calls
   * reject with `SunmiConnectionError`). This always returns the live one.
   *
   * Keeps the SDK binding open for the life of the process. That is deliberate: releasing it calls
   * `PrinterSdk.destroy()`, which would kill the very printer this just handed you. Call
   * `shutdown()` if you really need it released.
   *
   * Rejects — never throws synchronously — with `SunmiPlatformNotSupportedError` on iOS, or
   * `SunmiConnectionError` if no printer is reported within `timeoutMs`. Retrying after a timeout is
   * free: discovery is still running, so a retry resolves the instant the bind lands.
   *
   * Note it does NOT fall back to the first entry of the printer list when there is no default. The
   * built-in printer appears in that list under a different id and route (`SI_<serial>` rather than
   * `Sunmi_<serial>`), so `printers[0]` would be a different printer, not a substitute — if you want
   * to choose from the list, use `discover()` and choose explicitly.
   */
  static async getDefaultPrinter(options: SunmiGetDefaultPrinterOptions = {}): Promise<SunmiPrinter> {
    const { timeoutMs = DEFAULT_DISCOVERY_TIMEOUT_MS } = options;
    if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) {
      throw new RangeError('SunmiPrinter.getDefaultPrinter: timeoutMs must be a finite number greater than 0.');
    }

    // `async` is load-bearing: getSunmiPrinterModule() throws synchronously on iOS, and startHub()
    // throws synchronously when the print service is missing. Inside an async method both become
    // rejections, so callers only ever need a .catch(). (`discover()` is sync and still throws.)
    const hub = startHub(getSunmiPrinterModule(), createPrinter);
    markKeepalive(hub); // Before any await, so no callback can observe an unheld hub and tear it down.

    const cached = peekDefault(hub);
    if (cached) return cached;

    return new Promise<SunmiPrinter>((resolve, reject) => {
      let settled = false;
      const cleanups: Unsubscribe[] = [];
      const runCleanups = () => {
        while (cleanups.length > 0) cleanups.pop()?.();
      };

      const settle = (act: () => void) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        runCleanups();
        act();
      };

      // A timeout must NEVER tear the session down. `stopDiscovery()` maps to `PrinterSdk.destroy()`,
      // and the only states we can time out in are "bind still in flight" and "bound, printer not
      // answering yet" — destroying the SDK in the first makes the retry strictly *less* likely to
      // succeed than doing nothing, and in the second it throws away a healthy binding. This rejects
      // the promise, not the session. Only shutdown() releases the binding.
      const timer = setTimeout(
        () => settle(() => reject(new SunmiConnectionError(timeoutMessage(peekPrinters(hub).length, timeoutMs)))),
        timeoutMs,
      );

      cleanups.push(onShutdown(hub, error => settle(() => reject(error))));
      cleanups.push(subscribe(hub, { onDefaultPrinter: printer => settle(() => resolve(printer)) }));
      // Both the SDK (from inside `startDiscovery`, on the warm path) and `subscribe`'s replay of an
      // already-known printer call back SYNCHRONOUSLY — so `settle` may have already drained
      // `cleanups` before the subscription above was even pushed onto it. Drain whatever is left.
      if (settled) runCleanups();
    });
  }

  /**
   * Releases the SDK binding (`PrinterSdk.destroy()`). Every `SunmiPrinter` you are holding is dead
   * afterwards, and any in-flight `getDefaultPrinter()` rejects immediately.
   *
   * Rarely needed. It exists to recover a wedged print service — this SDK has no "binding lost"
   * event, so a dead binder only ever surfaces as a failed call — and to stop the readiness polling
   * that `getDefaultPrinter()`'s keepalive would otherwise leave running forever. A later
   * `getDefaultPrinter()` or `discover()` re-binds from scratch. No-op on iOS.
   */
  static shutdown(): void {
    let module;
    try {
      module = getSunmiPrinterModule();
    } catch (cause) {
      if (cause instanceof SunmiPlatformNotSupportedError) return; // Nothing was ever bound.
      throw cause;
    }
    teardown(module);
  }

  static setLogging(enabled: boolean, tag = '[PrinterX]'): void {
    getSunmiPrinterModule().setLogging(enabled, tag);
  }

  // The `async` on each of these is load-bearing, not decoration: `getSunmiPrinterModule()` throws
  // synchronously on iOS, so without it these would throw *synchronously* despite returning a
  // Promise, and a caller's `.catch()` would never see it.

  /** Jumps to the system printer-config UI. Requires print service >= 6.6.32. */
  static async openSystemSettings(item: SunmiSettingItem): Promise<boolean> {
    return getSunmiPrinterModule()
      .startSettings(item)
      .catch(cause => mapNativeError(cause));
  }

  /** Global setting, print service >= 6.11.23. */
  static async setDensity(density: SunmiDensity): Promise<void> {
    return getSunmiPrinterModule()
      .setDensity(density)
      .catch(cause => mapNativeError(cause));
  }

  /** Global setting, print service >= 6.11.23. */
  static async setFontType(fontType: SunmiFontType): Promise<void> {
    return getSunmiPrinterModule()
      .setFontType(fontType)
      .catch(cause => mapNativeError(cause));
  }

  /** Financial devices only — rejects with `SunmiCapabilityError` on other hardware. Print service >= 6.11.23. */
  static async setSpeed(speed: SunmiSpeed): Promise<void> {
    return getSunmiPrinterModule()
      .setSpeed(speed)
      .catch(cause => mapNativeError(cause));
  }

  /** Global setting, print service >= 6.11.23. */
  static async setAlert(enabled: boolean): Promise<void> {
    return getSunmiPrinterModule()
      .setAlert(enabled)
      .catch(cause => mapNativeError(cause));
  }

  /** Global setting, print service >= 6.11.23. */
  static async setBootAlert(enabled: boolean): Promise<void> {
    return getSunmiPrinterModule()
      .setBootAlert(enabled)
      .catch(cause => mapNativeError(cause));
  }

  /** `printer.toString()` from the native SDK — unique on this device only, not portable across devices. */
  get id(): string {
    return this.handle.id;
  }

  // --- Status ----------------------------------------------------------------------------

  getStatus(): Promise<SunmiPrinterStatus> {
    return this.handle.queryApi.getStatus().catch(cause => mapNativeError(cause));
  }

  getInfo(key: SunmiPrinterInfoKey): Promise<string | null> {
    return this.handle.queryApi.getInfo(key).catch(cause => mapNativeError(cause));
  }

  getAccessoryInfo(key: SunmiAccessoryInfoKey): Promise<string | null> {
    return this.handle.queryApi.getAccessoryInfo(key).catch(cause => mapNativeError(cause));
  }

  /**
   * Pure-TS polling helper — this package's v1 substitute for a native status-broadcast event
   * stream (see the "Limitations" docs page). Calls `onChange` only when the status actually
   * changes since the last poll. A failed poll (e.g. a dead binder) is reported to `onError`
   * instead of becoming an unhandled rejection; polling continues regardless. Returns an
   * unsubscribe that clears the interval.
   */
  watchStatus(
    intervalMs: number,
    onChange: (status: SunmiPrinterStatus) => void,
    onError?: (error: unknown) => void,
  ): Unsubscribe {
    let last: SunmiPrinterStatus | undefined;
    const id = setInterval(() => {
      this.getStatus()
        .then(status => {
          if (status !== last) {
            last = status;
            onChange(status);
          }
        })
        .catch((error: unknown) => onError?.(error));
    }, intervalMs);
    return () => clearInterval(id);
  }

  // --- Line-mode printing (ordinary thermal receipts) -------------------------------------

  initLine(style: SunmiLineStyle): Promise<void> {
    return this.handle.lineApi.initLine(style).catch(cause => mapNativeError(cause));
  }

  /** Buffers without printing — the LAST call's text must end with a line break to flush. */
  addText(text: string, style?: SunmiTextStyle): Promise<void> {
    return this.handle.lineApi.addText(text, style).catch(cause => mapNativeError(cause));
  }

  printText(text: string, style?: SunmiTextStyle): Promise<void> {
    return this.handle.lineApi.printText(text, style).catch(cause => mapNativeError(cause));
  }

  printColumns(text: string[], colsWidthRatio: number[], styles?: SunmiColumnTextStyle[]): Promise<void> {
    if (text.length !== colsWidthRatio.length) {
      throw new RangeError('printColumns: text and colsWidthRatio must be the same length.');
    }
    return this.handle.lineApi.printTexts(text, colsWidthRatio, styles).catch(cause => mapNativeError(cause));
  }

  /** `style.readable`, if set: `'posOne'` prints the human-readable text above the barcode,
   *  `'posTwo'` below, `'posThree'` both above and below. */
  printBarcode(code: string, style?: SunmiBarcodeStyle): Promise<void> {
    return this.handle.lineApi.printBarCode(code, style).catch(cause => mapNativeError(cause));
  }

  printQrCode(code: string, style?: SunmiQrStyle): Promise<void> {
    return this.handle.lineApi.printQrCode(code, style).catch(cause => mapNativeError(cause));
  }

  /**
   * `imageUri`: a `file://` path, Android `content://` URI, or `http(s)://` URL — loaded and
   * decoded internally via `fetch`. Opaque background required — transparent renders black.
   */
  async printImage(imageUri: string, style?: SunmiBitmapStyle): Promise<void> {
    const bytes = await resolveImageBytes(imageUri);
    return this.handle.lineApi.printBitmap(bytes, style).catch(cause => mapNativeError(cause));
  }

  printDividingLine(style: SunmiDividingLineStyle, offsetPx = 0): Promise<void> {
    return this.handle.lineApi.printDividingLine(style, offsetPx).catch(cause => mapNativeError(cause));
  }

  /** Feeds to exit + auto-cuts if a cutter is present. */
  feedAndCut(): Promise<void> {
    return this.handle.lineApi.autoOut().catch(cause => mapNativeError(cause));
  }

  /** Runs `body` with line-print commands buffered, then flushes as one transaction. */
  async transaction(body: () => Promise<void>): Promise<void> {
    await this.handle.lineApi.enableTransMode(true).catch(cause => mapNativeError(cause));
    try {
      await body();
      await this.handle.lineApi.printTrans().catch(cause => mapNativeError(cause));
    } finally {
      await this.handle.lineApi.enableTransMode(false).catch(cause => mapNativeError(cause));
    }
  }

  // --- Canvas / label printing -------------------------------------------------------------
  // Requires the printer already be switched to label/black-mark mode (device Settings, or
  // SunmiPrinter.openSystemSettings('type')) — this package does not flip the mode
  // automatically.

  initCanvas(style: SunmiCanvasStyle): Promise<void> {
    return this.handle.canvasApi.initCanvas(style).catch(cause => mapNativeError(cause));
  }

  renderText(text: string, style: SunmiTextStyle): Promise<void> {
    return this.handle.canvasApi.renderText(text, style).catch(cause => mapNativeError(cause));
  }

  /** `style.readable`, if set: `'posOne'` = bottom-left of the barcode, `'posTwo'` = bottom-center,
   *  `'posThree'` = bottom-right — a different layout than `printBarcode`'s use of the same values. */
  renderBarcode(code: string, style?: SunmiBarcodeStyle): Promise<void> {
    return this.handle.canvasApi.renderBarCode(code, style).catch(cause => mapNativeError(cause));
  }

  renderQrCode(text: string, style?: SunmiQrStyle): Promise<void> {
    return this.handle.canvasApi.renderQrCode(text, style).catch(cause => mapNativeError(cause));
  }

  /** `imageUri`: a `file://` path, Android `content://` URI, or `http(s)://` URL. */
  async renderImage(imageUri: string, style?: SunmiBitmapStyle): Promise<void> {
    const bytes = await resolveImageBytes(imageUri);
    return this.handle.canvasApi.renderBitmap(bytes, style).catch(cause => mapNativeError(cause));
  }

  renderArea(style: SunmiAreaStyle): Promise<void> {
    return this.handle.canvasApi.renderArea(style).catch(cause => mapNativeError(cause));
  }

  /** `copies` > 0 for label printers (one print per label). */
  printCanvas(copies = 1): Promise<void> {
    if (copies < 1) {
      throw new RangeError('printCanvas: copies must be >= 1.');
    }
    return this.handle.canvasApi.printCanvas(copies).catch(cause => mapNativeError(cause));
  }

  // --- File printing (specific external printer models only) -----------------------------

  printFile(path: string, style?: SunmiFileStyle): Promise<void> {
    return this.handle.fileApi.printFile(path, style).catch(cause => mapNativeError(cause));
  }

  // --- Cash drawer -------------------------------------------------------------------------

  openCashDrawer(): Promise<void> {
    return this.handle.cashDrawerApi.open().catch(cause => mapNativeError(cause));
  }

  isCashDrawerOpen(): Promise<boolean> {
    return this.handle.cashDrawerApi.isOpen().catch(cause => mapNativeError(cause));
  }

  // --- LCD customer display (T1 MINI / T2 MINI / D3 MINI only) ---------------------------

  /** Sequences the "wake, then init" requirement Sunmi's docs call for before other LCD calls. */
  async lcdWakeAndInit(): Promise<void> {
    await this.lcdConfig('wake');
    await this.lcdConfig('init');
  }

  lcdConfig(command: SunmiLcdCommand): Promise<void> {
    return this.handle.lcdApi.config(command).catch(cause => mapNativeError(cause));
  }

  /** 128x40-dot screen. `size`: 6-40, default 32. Text length limit is `128/size` chars. */
  lcdShowText(text: string, size = 32, fill = false): Promise<void> {
    return this.handle.lcdApi.showText(text, size, fill).catch(cause => mapNativeError(cause));
  }

  lcdShowTexts(text: string[], align: number[]): Promise<void> {
    return this.handle.lcdApi.showTexts(text, align).catch(cause => mapNativeError(cause));
  }

  /**
   * `imageUri`: a `file://` path, Android `content://` URI, or `http(s)://` URL. The image
   * must be exactly 128x40px.
   */
  async lcdShowImage(imageUri: string): Promise<void> {
    const bytes = await resolveImageBytes(imageUri);
    return this.handle.lcdApi.showBitmap(bytes).catch(cause => mapNativeError(cause));
  }

  /** Segment screen (D3 MINI/PRO) only. Up to 7 chars, 0-9/A-Z/'.'. */
  lcdShowDigital(digital: string): Promise<void> {
    if (digital.length > 7) {
      throw new RangeError('lcdShowDigital: digital must be <= 7 characters.');
    }
    return this.handle.lcdApi.showDigital(digital).catch(cause => mapNativeError(cause));
  }
}
