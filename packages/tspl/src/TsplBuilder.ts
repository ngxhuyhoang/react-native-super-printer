import { ByteWriter } from './ByteWriter';
import { barcodeCommand } from './TsplBarcode';
import { bitmapCommand } from './TsplBitmap';
import {
  blackMarkCommand,
  clsCommand,
  densityCommand,
  directionCommand,
  gapCommand,
  offsetCommand,
  printCommand,
  referenceCommand,
  sizeCommand,
  speedCommand,
  textCommand,
} from './TsplCommands';
import { qrCodeCommand } from './TsplQrCode';
import type { BarcodeOptions, BitmapOptions, ImageInput, QrCodeOptions, TextOptions } from './types';

/**
 * Fluent TSPL command builder — every method appends a command and returns `this`; call
 * `build()` once at the end to get the raw `Uint8Array` to hand to any transport's
 * `PrinterConnection.write()` call (e.g. `SunmiConnection` from `@super-printer/sunmi`):
 * ```ts
 * const bytes = new TsplBuilder().size(40, 30).gap(2, 0).cls().text(10, 10, 'Hello').print().build();
 * await printer.write(bytes);
 * ```
 */
export class TsplBuilder {
  private readonly writer = new ByteWriter();

  private line(command: string): this {
    this.writer.pushLine(command);
    return this;
  }

  /** `SIZE` — the label's physical dimensions. Call this before anything else. */
  size(widthMm: number, heightMm: number): this {
    return this.line(sizeCommand(widthMm, heightMm));
  }

  /** `GAP` — die-cut/gap-sensor label stock. Continuous/gapless stock is `gap(0, 0)`. */
  gap(gapMm: number, offsetMm = 0): this {
    return this.line(gapCommand(gapMm, offsetMm));
  }

  /** `BLINE` — black-mark sensor label stock. */
  blackMark(heightMm: number, offsetMm = 0): this {
    return this.line(blackMarkCommand(heightMm, offsetMm));
  }

  /** `CLS` — clears the image buffer. Call before composing each new label. */
  cls(): this {
    return this.line(clsCommand());
  }

  /** `DIRECTION` — print direction. The semantic meaning of `0` vs `1` is genuinely disputed
   *  across printer vendors; this passes the value through uninterpreted. */
  direction(direction: 0 | 1, mirror?: boolean): this {
    return this.line(directionCommand(direction, mirror));
  }

  /** `REFERENCE` — shifts the origin point for all subsequent coordinates. */
  reference(x: number, y: number): this {
    return this.line(referenceCommand(x, y));
  }

  /** `OFFSET` — fine-tunes the vertical stop position, in mm. Can be negative. */
  offset(mm: number): this {
    return this.line(offsetCommand(mm));
  }

  /** `DENSITY` — print darkness, 0-15. */
  density(level: number): this {
    return this.line(densityCommand(level));
  }

  /** `SPEED` — print speed in inches/second. Legal values are a per-model lookup table, not a
   *  continuous spec — this only sanity-checks obviously-wrong input. */
  speed(inchesPerSecond: number): this {
    return this.line(speedCommand(inchesPerSecond));
  }

  text(x: number, y: number, content: string, options?: TextOptions): this {
    return this.line(textCommand(x, y, content, options));
  }

  barcode(x: number, y: number, data: string, options?: BarcodeOptions): this {
    return this.line(barcodeCommand(x, y, data, options));
  }

  qrcode(x: number, y: number, data: string, options?: QrCodeOptions): this {
    return this.line(qrCodeCommand(x, y, data, options));
  }

  bitmap(x: number, y: number, image: ImageInput, options?: BitmapOptions): this {
    this.writer.pushChunk(bitmapCommand(x, y, image, options));
    return this;
  }

  /** `PRINT` — prints `labels` label(s), `copies` copies of each. Call this last. */
  print(labels = 1, copies = 1): this {
    return this.line(printCommand(labels, copies));
  }

  /** Escape hatch for anything not covered above. A `string` is auto-CRLF'd like every other
   *  command; a `Uint8Array` is passed through unchanged for full manual control (e.g. a
   *  hand-built alternate-polarity `BITMAP` payload). */
  raw(command: string | Uint8Array): this {
    if (typeof command === 'string') {
      this.writer.pushLine(command);
    } else {
      this.writer.pushChunk(command);
    }
    return this;
  }

  build(): Uint8Array {
    return this.writer.toUint8Array();
  }
}
