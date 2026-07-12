export { EscPosBuilder } from './esc-pos-builder';
export type {
  Alignment,
  BarcodeOptions,
  BarcodeSymbology,
  CutMode,
  ImageInput,
  ImageMode,
  ImageOptions,
  QrCodeOptions,
  QrErrorCorrection,
  UnderlineMode,
} from './types';

// Deliberately NOT exported: EscPosCommands/EscPosBarcode/EscPosQrCode/EscPosImage/ImageEncoder/
// ByteWriter — implementation detail behind EscPosBuilder's fluent API. App code should only
// ever touch EscPosBuilder and the option/enum types above.
