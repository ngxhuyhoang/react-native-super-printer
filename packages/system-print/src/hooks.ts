import { useCallback, useState } from 'react';
import { SystemPrinter } from './system-printer';
import type { SystemPrintOptions } from './system-printer';

export type SystemPrintStatus = 'idle' | 'printing' | 'error';

export interface UseSystemPrintResult {
  status: SystemPrintStatus;
  error: Error | null;
  printPdf: (uri: string, options?: SystemPrintOptions) => Promise<void>;
  printImage: (uri: string, options?: SystemPrintOptions) => Promise<void>;
  printHtml: (html: string, options?: SystemPrintOptions) => Promise<void>;
}

function toError(cause: unknown): Error {
  return cause instanceof Error ? cause : new Error(String(cause));
}

/**
 * Wraps `SystemPrinter`'s three static methods with shared loading/error state — there's no
 * connection or instance identity to track (`SystemPrinter` carries no state of its own), so
 * unlike `usePrinter` this is just an async-action wrapper. All three methods share one
 * `status`/`error` pair; call `SystemPrinter` directly instead if you need independent tracking
 * per call.
 */
export function useSystemPrint(): UseSystemPrintResult {
  const [status, setStatus] = useState<SystemPrintStatus>('idle');
  const [error, setError] = useState<Error | null>(null);

  const run = useCallback(async (action: () => Promise<void>) => {
    setStatus('printing');
    setError(null);
    try {
      await action();
      setStatus('idle');
    } catch (cause) {
      const err = toError(cause);
      setStatus('error');
      setError(err);
      throw err;
    }
  }, []);

  const printPdf = useCallback(
    (uri: string, options?: SystemPrintOptions) => run(() => SystemPrinter.printPdf(uri, options)),
    [run],
  );
  const printImage = useCallback(
    (uri: string, options?: SystemPrintOptions) => run(() => SystemPrinter.printImage(uri, options)),
    [run],
  );
  const printHtml = useCallback(
    (html: string, options?: SystemPrintOptions) => run(() => SystemPrinter.printHtml(html, options)),
    [run],
  );

  return { status, error, printPdf, printImage, printHtml };
}
