export { TsplBuilder } from './tspl-builder';
export type {
  BarcodeOptions,
  BarcodeSymbology,
  BitmapMode,
  BitmapOptions,
  ImageInput,
  QrCodeOptions,
  QrErrorCorrection,
  Rotation,
  TextOptions,
} from './types';

// Deliberately NOT exported: tspl-commands/tspl-barcode/tspl-qr-code/tspl-bitmap/image-encoder/
// byte-writer — implementation detail behind TsplBuilder's fluent API. App code should only ever
// touch TsplBuilder and the option/enum types above.
