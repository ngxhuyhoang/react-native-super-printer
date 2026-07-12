import type { HybridObject } from 'react-native-nitro-modules';

/**
 * The single autolinked entry point (`NitroModules.createHybridObject('SystemPrintModule')`).
 * Wraps iOS AirPrint (`UIPrintInteractionController`) and Android `PrintManager` behind one
 * job-submission surface — NOT a `PrinterConnection`, there is no connect/write/raw-bytes
 * concept here at all.
 *
 * v1 scope: every method's Promise resolves once the native print UI (the iOS print sheet /
 * Android print dialog) has been PRESENTED to the user. None of them track completion,
 * cancellation, or success/failure of the underlying print job past that point — see the
 * package's "Limitations" doc page. The Promise only rejects if presentation itself fails.
 *
 * Obtains the current window (iOS) / activity (Android) to present from internally, never from
 * a JS-supplied argument — same convention as `@super-printer/sunmi`'s `SunmiPrinterModule`
 * obtaining `NitroModules.applicationContext`/`.currentActivity` itself.
 *
 * `jobName` is always resolved to a concrete, non-empty string by the `SystemPrinter` facade
 * before calling here — neither native implementation needs its own "no job name given"
 * fallback logic.
 */
export interface SystemPrintModule extends HybridObject<{ ios: 'swift'; android: 'kotlin' }> {
  /**
   * Presents the OS print UI for a local PDF file.
   *
   * `uri`: a `file://` path (both platforms) or an Android `content://` URI. Remote
   * `http(s)://` URLs are **not** supported in v1 — download to a local file first.
   *
   * Rejects with `SYSPRINT_UNREADABLE_CONTENT: ...` if `uri` can't be opened or isn't a valid
   * PDF, or `SYSPRINT_NO_ACTIVITY`/`SYSPRINT_NO_VIEW_CONTROLLER: ...` if there is no current
   * activity (Android) / window scene (iOS) to present from.
   */
  printPdf(uri: string, jobName: string): Promise<void>;

  /**
   * Presents the OS print UI for a local image file (JPEG/PNG, or whatever the platform's own
   * print pipeline decodes natively). Same URI-scheme support and rejection cases as `printPdf`.
   */
  printImage(uri: string, jobName: string): Promise<void>;

  /**
   * Renders `html` (iOS: `UIMarkupTextPrintFormatter`; Android: `WebView`'s print document
   * adapter) and presents the OS print UI for the result. Resolves once presented — rendering
   * happens internally first, so this takes strictly longer end-to-end than `printPdf`/
   * `printImage` for equivalent content, but resolve/reject semantics are identical. No
   * render-timeout in v1: HTML that references a slow/hanging remote resource can delay
   * resolution indefinitely (see Limitations).
   */
  printHtml(html: string, jobName: string): Promise<void>;
}
