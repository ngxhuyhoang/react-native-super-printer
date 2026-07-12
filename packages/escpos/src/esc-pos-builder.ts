import { ByteWriter } from './byte-writer';
import { barcodeCommand } from './esc-pos-barcode';
import {
  alignCommand,
  boldCommand,
  cutCommand,
  feedCommand,
  initCommand,
  openCashDrawerCommand,
  textSizeCommand,
  underlineCommand,
} from './esc-pos-commands';
import { imageCommand } from './esc-pos-image';
import { qrCodeCommand } from './esc-pos-qr-code';
import { encodeUtf8 } from './internal/encode-utf8';
import type {
  Alignment,
  BarcodeOptions,
  CutMode,
  ImageInput,
  ImageOptions,
  QrCodeOptions,
  UnderlineMode,
} from './types';

const LF = 0x0a;

/**
 * Fluent ESC/POS command builder — every method appends bytes and returns `this`; call `build()`
 * once at the end to get the raw `Uint8Array`. Hand it to whatever raw-bytes API your printer
 * package exposes (e.g. `@super-printer/sunmi`'s `SunmiPrinter.sendEscCommand`):
 * ```ts
 * const bytes = new EscPosBuilder().init().align('center').bold(true).line('Hello').cut().build();
 * await printer.sendEscCommand(bytes.buffer as ArrayBuffer); // build() always returns a fresh ArrayBuffer
 * ```
 */
export class EscPosBuilder {
  private readonly writer = new ByteWriter();

  /** `ESC @` — reset the printer to its power-on defaults. Call this first. */
  init(): this {
    return this.pushBytes(initCommand());
  }

  /** Justification for subsequent text/barcode/QR/image commands. */
  align(align: Alignment): this {
    return this.pushBytes(alignCommand(align));
  }

  bold(enabled: boolean): this {
    return this.pushBytes(boldCommand(enabled));
  }

  underline(mode: UnderlineMode): this {
    return this.pushBytes(underlineCommand(mode));
  }

  /** Character size multipliers, both `1-8`. */
  textSize(width: number, height: number): this {
    return this.pushBytes(textSizeCommand(width, height));
  }

  /** Appends `content`'s UTF-8 bytes with no trailing newline — see `line()` for that. */
  text(content: string): this {
    this.writer.pushChunk(encodeUtf8(content));
    return this;
  }

  /** `text(content)` followed by a line feed. */
  line(content: string): this {
    this.text(content);
    return this.pushBytes([LF]);
  }

  feed(lines = 1): this {
    return this.pushBytes(feedCommand(lines));
  }

  cut(mode: CutMode = 'full'): this {
    return this.pushBytes(cutCommand(mode));
  }

  openCashDrawer(pin: 0 | 1 = 0): this {
    return this.pushBytes(openCashDrawerCommand(pin));
  }

  barcode(data: string, options?: BarcodeOptions): this {
    return this.pushBytes(barcodeCommand(data, options));
  }

  qrcode(data: string, options?: QrCodeOptions): this {
    return this.pushBytes(qrCodeCommand(data, options));
  }

  image(image: ImageInput, options?: ImageOptions): this {
    return this.pushBytes(imageCommand(image, options));
  }

  /** Escape hatch for anything not covered above — e.g. `ESC t n` codepage select. */
  raw(bytes: Uint8Array): this {
    this.writer.pushChunk(bytes);
    return this;
  }

  build(): Uint8Array {
    return this.writer.toUint8Array();
  }

  private pushBytes(bytes: number[]): this {
    this.writer.pushChunk(Uint8Array.from(bytes));
    return this;
  }
}
