import type { HybridObject } from 'react-native-nitro-modules';
import type {
  SunmiAreaStyle,
  SunmiBarcodeStyle,
  SunmiBitmapStyle,
  SunmiCanvasStyle,
  SunmiQrStyle,
  SunmiTextStyle,
} from './types';

/**
 * Draws a complete label/receipt on a virtual canvas, then prints at once. Requires the
 * built-in printer already be switched to label/black-mark mode — either by the end user
 * (device Settings > SunmiPrinter) or programmatically via
 * `SunmiPrinterModule.startSettings('type')`. This package does not flip the mode
 * automatically (that would be an unsolicited system-UI jump mid-print).
 */
export interface SunmiCanvasApi extends HybridObject<{ android: 'kotlin' }> {
  initCanvas(style: SunmiCanvasStyle): Promise<void>;
  renderText(text: string, style: SunmiTextStyle): Promise<void>;
  renderBarCode(code: string, style?: SunmiBarcodeStyle): Promise<void>;
  renderQrCode(text: string, style?: SunmiQrStyle): Promise<void>;
  /** `bitmap`: PNG/JPEG-encoded bytes, decoded natively. Opaque background required. */
  renderBitmap(bitmap: ArrayBuffer, style?: SunmiBitmapStyle): Promise<void>;
  renderArea(style: SunmiAreaStyle): Promise<void>;
  /** `copies` > 0 for label printers (one print per label). */
  printCanvas(copies: number): Promise<void>;
}
