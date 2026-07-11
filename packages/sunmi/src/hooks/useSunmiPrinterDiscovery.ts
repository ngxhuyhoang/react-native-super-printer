import { useEffect, useState } from 'react';
import { SunmiPrinterDiscovery } from '../SunmiPrinterDiscovery';
import type { SunmiPrinter } from '../SunmiPrinter';

export interface UseSunmiPrinterDiscoveryResult {
  defaultPrinter: SunmiPrinter | null;
  printers: SunmiPrinter[];
  /** Set when starting discovery itself fails — e.g. `PlatformNotSupportedError` on iOS. */
  error: Error | null;
}

/**
 * Starts Sunmi printer discovery on mount, stops it on unmount. Either handler may fire more than
 * once, since SUNMI devices push updates in real time as printers are added, removed, or
 * reconfigured (see `SunmiPrinterDiscovery.start`'s own doc comment).
 *
 * `SunmiPrinterDiscovery.start()` throws synchronously on iOS (there's no Sunmi hardware to
 * discover) — caught here so that shows up as `error` instead of crashing the effect.
 */
export function useSunmiPrinterDiscovery(): UseSunmiPrinterDiscoveryResult {
  const [defaultPrinter, setDefaultPrinter] = useState<SunmiPrinter | null>(null);
  const [printers, setPrinters] = useState<SunmiPrinter[]>([]);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    try {
      return SunmiPrinterDiscovery.start({
        onDefaultPrinter: setDefaultPrinter,
        onPrinters: setPrinters,
      });
    } catch (cause) {
      setError(cause instanceof Error ? cause : new Error(String(cause)));
      return undefined;
    }
  }, []);

  return { defaultPrinter, printers, error };
}
