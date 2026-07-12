import type { HybridObject } from 'react-native-nitro-modules';
import type { SunmiPrinterHandle } from './sunmi-printer-handle.nitro';
import type { SunmiDensity, SunmiFontType, SunmiSettingItem, SunmiSpeed } from './types';

/**
 * The single autolinked entry point (`NitroModules.createHybridObject('SunmiPrinterModule')`).
 * Wraps the Java SDK's free-standing functions (getPrinter/log/destroy/startSettings/global
 * settings) — none of which are methods on a bound `Printer`. Obtains Context/Activity
 * internally via `NitroModules.applicationContext`/`.currentActivity`, never from a
 * JS-supplied argument.
 */
export interface SunmiPrinterModule extends HybridObject<{ android: 'kotlin' }> {
  /**
   * Mirrors `getPrinter(context, PrinterListen)`: may invoke either callback repeatedly for
   * the life of the binding — SUNMI devices push updates in real time as printers are added
   * or changed. This is not a one-shot call.
   */
  startDiscovery(
    onDefaultPrinter: (printer: SunmiPrinterHandle) => void,
    onPrinters: (printers: SunmiPrinterHandle[]) => void,
  ): void;

  /** Maps to `destroy()` — releases the SDK binding. */
  stopDiscovery(): void;

  /** Maps to `log(enable, tag)`. */
  setLogging(enabled: boolean, tag: string): void;

  /**
   * Jumps to the system printer-config UI. Requires print service >= 6.6.32; resolves
   * `false` if the jump could not be performed (e.g. no current Activity, or an unsupported
   * service version) rather than throwing, mirroring the Java `boolean` return.
   */
  startSettings(item: SunmiSettingItem): Promise<boolean>;

  // Global setting APIs (print service >= 6.11.23) — all AIDL binder calls, so all
  // Promise-returning (see sunmi-line-api.nitro.ts for why nothing here is `Sync`/bare `void`).
  setDensity(density: SunmiDensity): Promise<void>;
  setFontType(fontType: SunmiFontType): Promise<void>;
  /** Financial devices only; rejects with `SunmiCapabilityError` elsewhere. */
  setSpeed(speed: SunmiSpeed): Promise<void>;
  setAlert(enabled: boolean): Promise<void>;
  setBootAlert(enabled: boolean): Promise<void>;
}
