import { ConnectionError } from './errors';
import type { PrinterConnection, PrinterConnectionType, Unsubscribe } from './PrinterConnection';

/**
 * Thin, transport-agnostic orchestration over a `PrinterConnection`: connection
 * lifecycle passthrough plus a serialized write queue, so concurrent `write()`
 * calls (e.g. two components printing at once) don't interleave bytes on the
 * wire. Carries no protocol knowledge — ESC/POS and TSPL byte encoding live in
 * their own packages (@super-printer/escpos, /tspl), which build a Uint8Array
 * and hand it to `write()`.
 */
export class Printer {
  private writeQueue: Promise<void> = Promise.resolve();

  constructor(private readonly connection: PrinterConnection) {}

  get type(): PrinterConnectionType {
    return this.connection.type;
  }

  connect(): Promise<void> {
    return this.connection.connect();
  }

  disconnect(): Promise<void> {
    return this.connection.disconnect();
  }

  isConnected(): boolean {
    return this.connection.isConnected();
  }

  onDisconnect(handler: (reason?: string) => void): Unsubscribe {
    return this.connection.onDisconnect(handler);
  }

  onData(handler: (data: Uint8Array) => void): Unsubscribe {
    if (!this.connection.onData) {
      return () => {};
    }
    return this.connection.onData(handler);
  }

  /** Queues `data` behind any writes already in flight and sends it once they settle. */
  write(data: Uint8Array): Promise<void> {
    const next = this.writeQueue.then(() => {
      if (!this.connection.isConnected()) {
        throw new ConnectionError('Cannot write: printer is not connected.');
      }
      return this.connection.write(data);
    });
    // Swallow rejections in the chain itself so one failed write doesn't
    // permanently wedge the queue for subsequent, unrelated writes.
    this.writeQueue = next.catch(() => {});
    return next;
  }
}
