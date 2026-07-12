import { acquireDiscoverySession, releaseDiscoverySession } from './internal/discovery-session';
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
  /** Fires with the SDK's resolved default printer (built-in, or the current custom default). */
  onDefaultPrinter?: (printer: SunmiPrinter) => void;
  /** Fires with every printer currently integrated on the device (built-in + user-added). */
  onPrinters?: (printers: SunmiPrinter[]) => void;
}

/**
 * Ergonomic wrapper over one bound `SunmiPrinterHandle` (obtained via
 * `SunmiPrinter.discover`). This exposes the full Sunmi-exclusive surface (line/canvas/label
 * printing, file printing, status, cash drawer, LCD, and a raw ESC/POS/TSPL/ZPL command
 * passthrough so `@super-printer/escpos`/`tspl` bytes can be sent too).
 *
 * `SunmiPrinter` serves double duty: its static side finds/discovers printers (`discover`, plus
 * device-wide settings like `setDensity`/`setFontType`), while its instance side represents one
 * bound printer.
 *
 * Method names drop the underlying SDK's `xxxApi()` namespacing (`printer.printText(...)`, not
 * `printer.lineApi().printText(...)`) for call-site ergonomics — the HybridObject interface
 * names underneath keep the `Api` suffix for uniqueness/stack-trace clarity instead.
 */
export class SunmiPrinter {
  constructor(private readonly handle: SunmiPrinterHandle) {}

  // --- Discovery & device settings (static) ---------------------------------------------

  /**
   * Either handler may fire more than once: SUNMI devices push updates in real time as printers
   * are added, removed, or reconfigured via the device's Settings > SunmiPrinter screen.
   */
  static discover(handlers: SunmiDiscoveryHandlers): Unsubscribe {
    const module = getSunmiPrinterModule();
    module.startDiscovery(
      handle => handlers.onDefaultPrinter?.(new SunmiPrinter(handle)),
      handles => handlers.onPrinters?.(handles.map(handle => new SunmiPrinter(handle))),
    );
    // Another concurrent discover() caller may have an active session against this same
    // process-wide native singleton — refcounted so this caller's teardown doesn't kill the
    // other's, see `internal/discovery-session.ts`.
    acquireDiscoverySession(module);
    return () => releaseDiscoverySession(module);
  }

  static setLogging(enabled: boolean, tag = '[PrinterX]'): void {
    getSunmiPrinterModule().setLogging(enabled, tag);
  }

  /** Jumps to the system printer-config UI. Requires print service >= 6.6.32. */
  static openSystemSettings(item: SunmiSettingItem): Promise<boolean> {
    return getSunmiPrinterModule()
      .startSettings(item)
      .catch(cause => mapNativeError(cause));
  }

  /** Global setting, print service >= 6.11.23. */
  static setDensity(density: SunmiDensity): Promise<void> {
    return getSunmiPrinterModule()
      .setDensity(density)
      .catch(cause => mapNativeError(cause));
  }

  /** Global setting, print service >= 6.11.23. */
  static setFontType(fontType: SunmiFontType): Promise<void> {
    return getSunmiPrinterModule()
      .setFontType(fontType)
      .catch(cause => mapNativeError(cause));
  }

  /** Financial devices only — rejects with `SunmiCapabilityError` on other hardware. Print service >= 6.11.23. */
  static setSpeed(speed: SunmiSpeed): Promise<void> {
    return getSunmiPrinterModule()
      .setSpeed(speed)
      .catch(cause => mapNativeError(cause));
  }

  /** Global setting, print service >= 6.11.23. */
  static setAlert(enabled: boolean): Promise<void> {
    return getSunmiPrinterModule()
      .setAlert(enabled)
      .catch(cause => mapNativeError(cause));
  }

  /** Global setting, print service >= 6.11.23. */
  static setBootAlert(enabled: boolean): Promise<void> {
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

  // --- Raw command passthrough (target for @super-printer/escpos / /tspl bytes) ------------
  // No built-in write queue — concurrent calls are not serialized. If your app can issue
  // overlapping print calls, queue them yourself before calling these.

  sendEscCommand(data: ArrayBuffer): Promise<void> {
    return this.handle.commandApi.sendEscCommand(data).catch(cause => mapNativeError(cause));
  }

  sendTsplCommand(data: ArrayBuffer): Promise<void> {
    return this.handle.commandApi.sendTsplCommand(data).catch(cause => mapNativeError(cause));
  }

  sendZplCommand(data: ArrayBuffer): Promise<void> {
    return this.handle.commandApi.sendZplCommand(data).catch(cause => mapNativeError(cause));
  }
}
