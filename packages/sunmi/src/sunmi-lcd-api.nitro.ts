import type { HybridObject } from 'react-native-nitro-modules';
import type { SunmiLcdCommand } from './types';

/**
 * Customer-facing LCD display. Only present on specific hardware (T1 MINI, T2 MINI, D3
 * MINI) — calls reject with a capability error on other hardware, since the SDK doesn't
 * synchronously reject unsupported calls itself per Sunmi's own docs.
 */
export interface SunmiLcdApi extends HybridObject<{ android: 'kotlin' }> {
  /** "Can only be used after waking the device" per Sunmi docs — call `config('wake')` before `config('init')`/`config('clear')`/any `showX`. */
  config(command: SunmiLcdCommand): Promise<void>;
  /** 128x40-dot screen (T1 MINI, T2 MINI). `size`: 6-40, default 32. Text length limit is `128/size` chars. */
  showText(text: string, size?: number, fill?: boolean): Promise<void>;
  /** `align` is a per-line spacing-ratio array, same length as `text`. */
  showTexts(text: string[], align: number[]): Promise<void>;
  /** Must be exactly 128x40px, PNG/JPEG-encoded bytes. */
  showBitmap(bitmap: ArrayBuffer): Promise<void>;
  /** Segment screen (D3 MINI / D3 PRO accessory) only. Up to 7 chars, 0-9/A-Z/'.'. */
  showDigital(digital: string): Promise<void>;
}
