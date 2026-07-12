import type { HybridObject } from 'react-native-nitro-modules';
import type {
  SunmiBarcodeStyle,
  SunmiBitmapStyle,
  SunmiColumnTextStyle,
  SunmiDividingLineStyle,
  SunmiLineStyle,
  SunmiQrStyle,
  SunmiTextStyle,
} from './types';

/**
 * Line-mode thermal receipt printing — each call draws and prints one line immediately.
 *
 * Every method is `Promise<void>`/`Promise<T>`, never bare `void` or `Sync<...>`: every call
 * crosses an Android AIDL binder into the separate Sunmi print-service process. A `void`
 * method dispatches fire-and-forget with no way to propagate a thrown Kotlin exception back
 * to JS as a rejection; `Sync<...>` blocks the calling JS thread until the binder call
 * returns, which is actively harmful for calls Sunmi's own docs call slow (see
 * sunmi-query-api.nitro.ts) and merely unnecessary risk for the rest.
 */
export interface SunmiLineApi extends HybridObject<{ android: 'kotlin' }> {
  initLine(style: SunmiLineStyle): Promise<void>;
  /** Buffers without printing — the LAST `addText` call's text must end with a line break to flush. */
  addText(text: string, style?: SunmiTextStyle): Promise<void>;
  printText(text: string, style?: SunmiTextStyle): Promise<void>;
  /** `colsWidthRatio` are relative ratios, e.g. `[1, 2, 1]`. Per-column style needs service >= 6.5.0. */
  printTexts(text: string[], colsWidthRatio: number[], styles?: SunmiColumnTextStyle[]): Promise<void>;
  printBarCode(code: string, style?: SunmiBarcodeStyle): Promise<void>;
  printQrCode(code: string, style?: SunmiQrStyle): Promise<void>;
  /** `bitmap`: PNG/JPEG-encoded bytes, decoded natively. Opaque background required. */
  printBitmap(bitmap: ArrayBuffer, style?: SunmiBitmapStyle): Promise<void>;
  printDividingLine(style: SunmiDividingLineStyle, offsetPx: number): Promise<void>;
  /** Feeds to exit + auto-cuts if a cutter is present. */
  autoOut(): Promise<void>;
  /** Buffers all subsequent line-print commands instead of executing immediately. */
  enableTransMode(enable: boolean): Promise<void>;
  /** Flushes a buffered transaction. Rejects with a `resultCode`-bearing error on failure. */
  printTrans(): Promise<void>;
}
