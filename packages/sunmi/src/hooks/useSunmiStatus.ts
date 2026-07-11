import { useEffect, useState } from 'react';
import type { SunmiPrinter } from '../SunmiPrinter';
import type { SunmiPrinterStatus } from '../types';

export interface UseSunmiStatusResult {
  status: SunmiPrinterStatus | null;
  error: Error | null;
}

/**
 * Polls `printer.watchStatus()` every `intervalMs`. `status` stays `null` until the first poll
 * resolves, and resets to `null` whenever `printer` changes. Stops polling when `printer` is
 * `null`/`undefined` or on unmount.
 */
export function useSunmiStatus(
  printer: SunmiPrinter | null | undefined,
  intervalMs: number,
): UseSunmiStatusResult {
  const [status, setStatus] = useState<SunmiPrinterStatus | null>(null);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    setStatus(null);
    setError(null);
    if (!printer) return;
    return printer.watchStatus(intervalMs, setStatus, (cause) =>
      setError(cause instanceof Error ? cause : new Error(String(cause))),
    );
  }, [printer, intervalMs]);

  return { status, error };
}
