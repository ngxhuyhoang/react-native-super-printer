import type { HybridObject } from 'react-native-nitro-modules';

/**
 * Raw ESC/POS or TSPL byte passthrough — this is the HybridObject the TS-side
 * `SunmiPrinter.sendEscCommand`/`sendTsplCommand`/`sendZplCommand` are built on. Everything else
 * in this package is Sunmi-specific convenience on top of what this object (plus
 * `@super-printer/escpos` or `@super-printer/tspl`) can already do.
 */
export interface SunmiCommandApi extends HybridObject<{ android: 'kotlin' }> {
  sendEscCommand(data: ArrayBuffer): Promise<void>;
  /**
   * Label printers only. On devices that support a normal/label mode switch (e.g. V2s, V2s
   * Plus — this package's primary target), the printer must already be in label mode (see
   * sunmi-canvas-api.nitro.ts's doc comment) before this succeeds.
   */
  sendTsplCommand(data: ArrayBuffer): Promise<void>;
  /** Label printers only, ZPL instruction set (common on Zebra-compatible label printers). */
  sendZplCommand(data: ArrayBuffer): Promise<void>;
}
