export { SunmiConnection } from './SunmiConnection';
export type { SunmiConnectionMode, SunmiConnectionOptions } from './SunmiConnection';

export { SunmiPrinter } from './SunmiPrinter';
export { SunmiPrinterDiscovery } from './SunmiPrinterDiscovery';
export type { SunmiDiscoveryHandlers } from './SunmiPrinterDiscovery';

export { SunmiCapabilityError, SunmiNativeError, SunmiPrintJobError } from './errors';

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
} from './types';

// Deliberately NOT exported: the raw *.nitro.ts HybridObject interfaces (SunmiPrinterModule,
// SunmiPrinterHandle, SunmiLineApi, ...) and the native/* platform accessors — those are
// implementation detail. App code should only ever touch SunmiConnection / SunmiPrinter /
// SunmiPrinterDiscovery, the error classes, and the shared style/enum types above.
