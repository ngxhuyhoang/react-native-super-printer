import { getSystemPrintModule } from './native/get-system-print-module';
import { mapNativeError } from './internal/map-native-error';

/** `options?.jobName ?? fallback` alone doesn't substitute on an explicit empty/whitespace-only
 *  string — only `null`/`undefined` — which would forward `''` straight to native, contradicting
 *  the "always resolved to a concrete string" guarantee documented on `SystemPrintOptions.jobName`. */
function resolveJobName(jobName: string | undefined, fallback: string): string {
  return jobName && jobName.trim().length > 0 ? jobName : fallback;
}

export interface SystemPrintOptions {
  /**
   * Name shown in the OS print queue / print center. Android's `PrintManager.print()` requires
   * a job name as an actual call parameter (not just decorative), so this is always resolved to
   * a concrete string before reaching native — omit it and a generic per-method default is used.
   */
  jobName?: string;
}

/**
 * Static facade over AirPrint (iOS `UIPrintInteractionController`) / Android `PrintManager`.
 * Job-submission only — does NOT implement `PrinterConnection` and carries no instance state,
 * unlike `core.Printer`. Every method's Promise resolves once the native print UI has been
 * PRESENTED to the user — it does not track job completion, cancellation, or success/failure
 * past that point (see `SystemPrintModule.nitro.ts` and the package's Limitations doc page).
 */
export class SystemPrinter {
  /**
   * Presents the OS print UI for a local PDF file. `uri` accepts a `file://` path (both
   * platforms) or an Android `content://` URI — remote `http(s)://` URLs are not supported in
   * v1; download to a local file first.
   */
  static printPdf(uri: string, options?: SystemPrintOptions): Promise<void> {
    return getSystemPrintModule()
      .printPdf(uri, resolveJobName(options?.jobName, 'Document'))
      .catch(cause => mapNativeError(cause));
  }

  /** Presents the OS print UI for a local image file. Same URI-scheme support as `printPdf`. */
  static printImage(uri: string, options?: SystemPrintOptions): Promise<void> {
    return getSystemPrintModule()
      .printImage(uri, resolveJobName(options?.jobName, 'Image'))
      .catch(cause => mapNativeError(cause));
  }

  /** Renders `html` and presents the OS print UI for the result. */
  static printHtml(html: string, options?: SystemPrintOptions): Promise<void> {
    return getSystemPrintModule()
      .printHtml(html, resolveJobName(options?.jobName, 'Document'))
      .catch(cause => mapNativeError(cause));
  }
}
