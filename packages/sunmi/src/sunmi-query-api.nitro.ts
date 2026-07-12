import type { HybridObject } from 'react-native-nitro-modules';
import type { SunmiAccessoryInfoKey, SunmiPrinterInfoKey, SunmiPrinterStatus } from './types';

/**
 * Status/info queries. Both are `Promise<T>`, never Nitro `Sync<T>` — Sunmi's own docs warn
 * these calls are slow and recommend running them off the main thread; `Sync<T>` would block
 * the calling JS thread, which is exactly the wrong tool here.
 */
export interface SunmiQueryApi extends HybridObject<{ android: 'kotlin' }> {
  getStatus(): Promise<SunmiPrinterStatus>;
  /** Returns `null` where Sunmi's docs say a value "may be null" (e.g. PAPER on some hardware). */
  getInfo(info: SunmiPrinterInfoKey): Promise<string | null>;
  /** Info about a connected accessory (e.g. an external customer-display accessory). */
  getAccessoryInfo(info: SunmiAccessoryInfoKey): Promise<string | null>;
}
