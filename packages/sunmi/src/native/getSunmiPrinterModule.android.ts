import { NitroModules } from 'react-native-nitro-modules';
import type { SunmiPrinterModule } from '../SunmiPrinterModule.nitro';

let cached: SunmiPrinterModule | undefined;

export function getSunmiPrinterModule(): SunmiPrinterModule {
  if (!cached) {
    cached = NitroModules.createHybridObject<SunmiPrinterModule>('SunmiPrinterModule');
  }
  return cached;
}
