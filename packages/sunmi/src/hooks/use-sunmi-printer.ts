import { useMemo } from 'react';
import type { SunmiPrinter } from '../sunmi-printer';
import { useSunmiPrinterDiscovery } from './use-sunmi-printer-discovery';

export interface UseSunmiPrinterResult {
  /** The device's built-in printer, or `null` until the print service reports one. */
  printer: SunmiPrinter | null;
  /** Set when discovery can't even start — e.g. `SunmiPlatformNotSupportedError` on iOS. */
  error: Error | null;
}

/**
 * The device's built-in printer, as React state. This is the hook most apps want; reach for
 * `useSunmiPrinterDiscovery` only when you need the full printer list.
 *
 * Built on `SunmiPrinter.discover`, not `SunmiPrinter.getDefaultPrinter` — so it stops discovery when
 * your component unmounts instead of pinning the SDK binding open for the life of the process, and it
 * has no timeout to expire inside a render tree. `getDefaultPrinter()` is the right call from an event
 * handler; this is the right one for rendering. Both share a single native discovery listener, so
 * using them together costs nothing.
 *
 * There is no `isLoading`: it would be exactly `!printer && !error`. The SDK has no "finished looking,
 * and there is none" event, so a loading flag would sit at `true` forever on a device whose print
 * service never answers.
 */
export function useSunmiPrinter(): UseSunmiPrinterResult {
  const { defaultPrinter, error } = useSunmiPrinterDiscovery();

  return useMemo(() => ({ printer: defaultPrinter, error }), [defaultPrinter, error]);
}
