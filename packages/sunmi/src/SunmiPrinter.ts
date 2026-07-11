import type { Unsubscribe } from '@super-printer/core';
import { mapNativeError } from './internal/mapNativeError';
import { resolveImageBytes } from './internal/resolveImageBytes';
import type { SunmiPrinterHandle } from './SunmiPrinterHandle.nitro';
import type {
  SunmiAccessoryInfoKey,
  SunmiAreaStyle,
  SunmiBarcodeStyle,
  SunmiBitmapStyle,
  SunmiCanvasStyle,
  SunmiColumnTextStyle,
  SunmiDividingLineStyle,
  SunmiFileStyle,
  SunmiLcdCommand,
  SunmiLineStyle,
  SunmiPrinterInfoKey,
  SunmiPrinterStatus,
  SunmiQrStyle,
  SunmiTextStyle,
} from './types';

/**
 * Ergonomic wrapper over one bound `SunmiPrinterHandle` (obtained via
 * `SunmiPrinterDiscovery.start`). NOT a `PrinterConnection` — this exposes the full
 * Sunmi-exclusive surface (line/canvas/label printing, file printing, status, cash drawer,
 * LCD), unlike `SunmiConnection`, which only exists to satisfy `core.PrinterConnection`'s
 * narrow raw-bytes contract via `commandApi`.
 *
 * Method names drop the underlying SDK's `xxxApi()` namespacing (`printer.printText(...)`, not
 * `printer.lineApi().printText(...)`) for call-site ergonomics — the HybridObject interface
 * names underneath keep the `Api` suffix for uniqueness/stack-trace clarity instead.
 */
export class SunmiPrinter {
  constructor(private readonly handle: SunmiPrinterHandle) {}

  /** `printer.toString()` from the native SDK — unique on this device only, not portable across devices. */
  get id(): string {
    return this.handle.id;
  }

  // --- Status ----------------------------------------------------------------------------

  getStatus(): Promise<SunmiPrinterStatus> {
    return this.handle.queryApi.getStatus().catch((cause) => mapNativeError(cause));
  }

  getInfo(key: SunmiPrinterInfoKey): Promise<string | null> {
    return this.handle.queryApi.getInfo(key).catch((cause) => mapNativeError(cause));
  }

  getAccessoryInfo(key: SunmiAccessoryInfoKey): Promise<string | null> {
    return this.handle.queryApi.getAccessoryInfo(key).catch((cause) => mapNativeError(cause));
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
        .then((status) => {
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
    return this.handle.lineApi.initLine(style).catch((cause) => mapNativeError(cause));
  }

  /** Buffers without printing — the LAST call's text must end with a line break to flush. */
  addText(text: string, style?: SunmiTextStyle): Promise<void> {
    return this.handle.lineApi.addText(text, style).catch((cause) => mapNativeError(cause));
  }

  printText(text: string, style?: SunmiTextStyle): Promise<void> {
    return this.handle.lineApi.printText(text, style).catch((cause) => mapNativeError(cause));
  }

  printColumns(text: string[], colsWidthRatio: number[], styles?: SunmiColumnTextStyle[]): Promise<void> {
    if (text.length !== colsWidthRatio.length) {
      throw new RangeError('printColumns: text and colsWidthRatio must be the same length.');
    }
    return this.handle.lineApi.printTexts(text, colsWidthRatio, styles).catch((cause) => mapNativeError(cause));
  }

  printBarcode(code: string, style?: SunmiBarcodeStyle): Promise<void> {
    return this.handle.lineApi.printBarCode(code, style).catch((cause) => mapNativeError(cause));
  }

  printQrCode(code: string, style?: SunmiQrStyle): Promise<void> {
    return this.handle.lineApi.printQrCode(code, style).catch((cause) => mapNativeError(cause));
  }

  /**
   * `imageUri`: a `file://` path, Android `content://` URI, or `http(s)://` URL — loaded and
   * decoded internally via `fetch`. Opaque background required — transparent renders black.
   */
  async printImage(imageUri: string, style?: SunmiBitmapStyle): Promise<void> {
    const bytes = await resolveImageBytes(imageUri);
    return this.handle.lineApi.printBitmap(bytes, style).catch((cause) => mapNativeError(cause));
  }

  printDividingLine(style: SunmiDividingLineStyle, offsetPx = 0): Promise<void> {
    return this.handle.lineApi.printDividingLine(style, offsetPx).catch((cause) => mapNativeError(cause));
  }

  /** Feeds to exit + auto-cuts if a cutter is present. */
  feedAndCut(): Promise<void> {
    return this.handle.lineApi.autoOut().catch((cause) => mapNativeError(cause));
  }

  /** Runs `body` with line-print commands buffered, then flushes as one transaction. */
  async transaction(body: () => Promise<void>): Promise<void> {
    await this.handle.lineApi.enableTransMode(true).catch((cause) => mapNativeError(cause));
    try {
      await body();
      await this.handle.lineApi.printTrans().catch((cause) => mapNativeError(cause));
    } finally {
      await this.handle.lineApi.enableTransMode(false).catch((cause) => mapNativeError(cause));
    }
  }

  // --- Canvas / label printing -------------------------------------------------------------
  // Requires the printer already be switched to label/black-mark mode (device Settings, or
  // SunmiPrinterDiscovery.openSystemSettings('type')) — this package does not flip the mode
  // automatically.

  initCanvas(style: SunmiCanvasStyle): Promise<void> {
    return this.handle.canvasApi.initCanvas(style).catch((cause) => mapNativeError(cause));
  }

  renderText(text: string, style: SunmiTextStyle): Promise<void> {
    return this.handle.canvasApi.renderText(text, style).catch((cause) => mapNativeError(cause));
  }

  renderBarcode(code: string, style?: SunmiBarcodeStyle): Promise<void> {
    return this.handle.canvasApi.renderBarCode(code, style).catch((cause) => mapNativeError(cause));
  }

  renderQrCode(text: string, style?: SunmiQrStyle): Promise<void> {
    return this.handle.canvasApi.renderQrCode(text, style).catch((cause) => mapNativeError(cause));
  }

  /** `imageUri`: a `file://` path, Android `content://` URI, or `http(s)://` URL. */
  async renderImage(imageUri: string, style?: SunmiBitmapStyle): Promise<void> {
    const bytes = await resolveImageBytes(imageUri);
    return this.handle.canvasApi.renderBitmap(bytes, style).catch((cause) => mapNativeError(cause));
  }

  renderArea(style: SunmiAreaStyle): Promise<void> {
    return this.handle.canvasApi.renderArea(style).catch((cause) => mapNativeError(cause));
  }

  /** `copies` > 0 for label printers (one print per label). */
  printCanvas(copies = 1): Promise<void> {
    if (copies < 1) {
      throw new RangeError('printCanvas: copies must be >= 1.');
    }
    return this.handle.canvasApi.printCanvas(copies).catch((cause) => mapNativeError(cause));
  }

  // --- File printing (specific external printer models only) -----------------------------

  printFile(path: string, style?: SunmiFileStyle): Promise<void> {
    return this.handle.fileApi.printFile(path, style).catch((cause) => mapNativeError(cause));
  }

  // --- Cash drawer -------------------------------------------------------------------------

  openCashDrawer(): Promise<void> {
    return this.handle.cashDrawerApi.open().catch((cause) => mapNativeError(cause));
  }

  isCashDrawerOpen(): Promise<boolean> {
    return this.handle.cashDrawerApi.isOpen().catch((cause) => mapNativeError(cause));
  }

  // --- LCD customer display (T1 MINI / T2 MINI / D3 MINI only) ---------------------------

  /** Sequences the "wake, then init" requirement Sunmi's docs call for before other LCD calls. */
  async lcdWakeAndInit(): Promise<void> {
    await this.lcdConfig('wake');
    await this.lcdConfig('init');
  }

  lcdConfig(command: SunmiLcdCommand): Promise<void> {
    return this.handle.lcdApi.config(command).catch((cause) => mapNativeError(cause));
  }

  /** 128x40-dot screen. `size`: 6-40, default 32. Text length limit is `128/size` chars. */
  lcdShowText(text: string, size = 32, fill = false): Promise<void> {
    return this.handle.lcdApi.showText(text, size, fill).catch((cause) => mapNativeError(cause));
  }

  lcdShowTexts(text: string[], align: number[]): Promise<void> {
    return this.handle.lcdApi.showTexts(text, align).catch((cause) => mapNativeError(cause));
  }

  /**
   * `imageUri`: a `file://` path, Android `content://` URI, or `http(s)://` URL. The image
   * must be exactly 128x40px.
   */
  async lcdShowImage(imageUri: string): Promise<void> {
    const bytes = await resolveImageBytes(imageUri);
    return this.handle.lcdApi.showBitmap(bytes).catch((cause) => mapNativeError(cause));
  }

  /** Segment screen (D3 MINI/PRO) only. Up to 7 chars, 0-9/A-Z/'.'. */
  lcdShowDigital(digital: string): Promise<void> {
    if (digital.length > 7) {
      throw new RangeError('lcdShowDigital: digital must be <= 7 characters.');
    }
    return this.handle.lcdApi.showDigital(digital).catch((cause) => mapNativeError(cause));
  }

  // --- Raw passthrough (escape hatch — prefer @super-printer/escpos / /tspl through
  // SunmiConnection instead, which gives you a full core.Printer with a serialized write queue) --

  sendEscCommand(data: ArrayBuffer): Promise<void> {
    return this.handle.commandApi.sendEscCommand(data).catch((cause) => mapNativeError(cause));
  }

  sendTsplCommand(data: ArrayBuffer): Promise<void> {
    return this.handle.commandApi.sendTsplCommand(data).catch((cause) => mapNativeError(cause));
  }

  sendZplCommand(data: ArrayBuffer): Promise<void> {
    return this.handle.commandApi.sendZplCommand(data).catch((cause) => mapNativeError(cause));
  }
}
