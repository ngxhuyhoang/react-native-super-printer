export { SunmiPrinter } from './sunmi-printer';
export type { SunmiDiscoveryHandlers, SunmiGetDefaultPrinterOptions } from './sunmi-printer';

export {
  SunmiCapabilityError,
  SunmiConnectionError,
  SunmiError,
  SunmiNativeError,
  SunmiPlatformNotSupportedError,
  SunmiPrintJobError,
} from './errors';

export type {
  SunmiAccessoryInfoKey,
  SunmiAlign,
  SunmiAreaShape,
  SunmiAreaStyle,
  SunmiBarcodeStyle,
  SunmiBarcodeSymbology,
  SunmiBaseStyle,
  SunmiBitmapStyle,
  SunmiCanvasRotate,
  SunmiCanvasStyle,
  SunmiColumnTextStyle,
  SunmiDensity,
  SunmiDividingLineKind,
  SunmiDividingLineStyle,
  SunmiFileDuplex,
  SunmiFileStyle,
  SunmiFontType,
  SunmiHumanReadable,
  SunmiImageAlgorithm,
  SunmiLcdCommand,
  SunmiLineRotate,
  SunmiLineStyle,
  SunmiPrinterInfoKey,
  SunmiPrinterStatus,
  SunmiQrErrorLevel,
  SunmiQrStyle,
  SunmiRenderColor,
  SunmiSettingItem,
  SunmiSpeed,
  SunmiTextStyle,
  Unsubscribe,
} from './types';

// Deliberately NOT exported: the raw *.nitro.ts HybridObject interfaces (SunmiPrinterModule,
// SunmiPrinterHandle, SunmiLineApi, ...) and the native/* platform accessors — those are
// implementation detail. App code should only ever touch SunmiPrinter, the error classes, and
// the shared style/enum types above.
