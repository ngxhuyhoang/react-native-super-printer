import type { HybridObject } from 'react-native-nitro-modules';
import type { SunmiFileStyle } from './types';

/** Direct file printing (PDF/JPEG), for specific supported external printer models only
 *  (PANTUM P3017D/CP1100/BP5126DN, HPRT U100). */
export interface SunmiFileApi extends HybridObject<{ android: 'kotlin' }> {
  /** `path`: absolute local path, network URL, or local content URI. */
  printFile(path: string, style?: SunmiFileStyle): Promise<void>;
}
