import { NitroModules } from 'react-native-nitro-modules';
import type { SystemPrintModule } from '../system-print-module.nitro';

let cached: SystemPrintModule | undefined;

export function getSystemPrintModule(): SystemPrintModule {
  if (!cached) {
    cached = NitroModules.createHybridObject<SystemPrintModule>('SystemPrintModule');
  }
  return cached;
}
