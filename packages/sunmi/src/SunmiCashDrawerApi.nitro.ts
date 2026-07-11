import type { HybridObject } from 'react-native-nitro-modules';

export interface SunmiCashDrawerApi extends HybridObject<{ android: 'kotlin' }> {
  open(): Promise<void>;
  isOpen(): Promise<boolean>;
}
