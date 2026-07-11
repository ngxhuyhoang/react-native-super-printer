import type { Unsubscribe } from '@super-printer/core';
import { acquireDiscoverySession, releaseDiscoverySession } from './internal/discoverySession';
import { getSunmiPrinterModule } from './native/getSunmiPrinterModule';
import { mapNativeError } from './internal/mapNativeError';
import { SunmiPrinter } from './SunmiPrinter';
import type { SunmiDensity, SunmiFontType, SunmiSettingItem, SunmiSpeed } from './types';

export interface SunmiDiscoveryHandlers {
  /** Fires with the SDK's resolved default printer (built-in, or the current custom default). */
  onDefaultPrinter?: (printer: SunmiPrinter) => void;
  /** Fires with every printer currently integrated on the device (built-in + user-added). */
  onPrinters?: (printers: SunmiPrinter[]) => void;
}

/**
 * Static facade over `SunmiPrinterModule` — printer discovery plus device-wide settings, not
 * tied to any one bound printer. Either handler in `start()` may fire more than once: SUNMI
 * devices push updates in real time as printers are added, removed, or reconfigured via the
 * device's Settings > SunmiPrinter screen.
 */
export class SunmiPrinterDiscovery {
  static start(handlers: SunmiDiscoveryHandlers): Unsubscribe {
    const module = getSunmiPrinterModule();
    module.startDiscovery(
      handle => handlers.onDefaultPrinter?.(new SunmiPrinter(handle)),
      handles => handlers.onPrinters?.(handles.map(handle => new SunmiPrinter(handle))),
    );
    // `SunmiConnection` may also have an active session against this same process-wide native
    // singleton — refcounted so this consumer's teardown doesn't kill the other's, see
    // `internal/discoverySession.ts`.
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
}
