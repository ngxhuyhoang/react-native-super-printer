import { ConnectionError, type PrinterConnection, type Unsubscribe } from '@super-printer/core';
import { mapNativeError } from './internal/mapNativeError';
import { createTcpConnection } from './native/createTcpConnection';
import type { TcpConnection as NativeTcpConnection } from './Tcp.nitro';

export interface TcpConnectionOptions {
  /** IP address or hostname of the printer, e.g. `"192.168.1.50"`. */
  host: string;
  /** Defaults to `9100` — the de facto standard raw ESC/POS-over-network port most thermal/POS
   *  printers (XPrinter and similar) listen on. */
  port?: number;
  /** How long `connect()` waits before rejecting with `TimeoutError`. Defaults to `10000`. */
  connectTimeoutMs?: number;
}

const DEFAULT_PORT = 9100;
const DEFAULT_CONNECT_TIMEOUT_MS = 10_000;

/**
 * Adapts one native `TcpConnection` HybridObject to `@super-printer/core`'s `PrinterConnection`:
 * ```ts
 * const printer = new Printer(new TcpPrinterConnection({ host: '192.168.1.50' }));
 * ```
 *
 * Deliberately NOT built on a cached singleton — `createTcpConnection()` is a factory, and this
 * constructor calls it exactly once, so two `TcpPrinterConnection` instances are two fully
 * independent sockets. `setOnDataListener`/`setOnDisconnectListener` are also registered exactly
 * once here (not per `connect()` call) and fan the single native callback out to this instance's
 * own `Set`s of subscriber handlers, satisfying `PrinterConnection`'s multi-subscriber
 * `Unsubscribe` contract.
 */
export class TcpPrinterConnection implements PrinterConnection {
  readonly type = 'tcp' as const;

  private readonly native: NativeTcpConnection;
  private readonly dataHandlers = new Set<(data: Uint8Array) => void>();
  private readonly disconnectHandlers = new Set<(reason?: string) => void>();
  /** Coalesces concurrent `connect()` callers onto a single in-flight native call — an
   *  ergonomics nicety (so e.g. two UI triggers calling `connect()` back-to-back share one
   *  attempt), not a correctness requirement: native's own `socket != null` check is the real
   *  guard against opening two sockets. */
  private connectPromise: Promise<void> | null = null;

  constructor(private readonly options: TcpConnectionOptions) {
    this.native = createTcpConnection();

    this.native.setOnDataListener(data => {
      const bytes = new Uint8Array(data);
      this.dataHandlers.forEach(handler => handler(bytes));
    });

    this.native.setOnDisconnectListener(reason => {
      // Only ever invoked by native for unsolicited drops (see Tcp.nitro.ts) — reason is always set.
      this.disconnectHandlers.forEach(handler => handler(reason));
    });
  }

  isConnected(): boolean {
    return this.native.isConnected();
  }

  connect(): Promise<void> {
    if (this.native.isConnected()) {
      return Promise.resolve();
    }
    if (this.connectPromise) {
      return this.connectPromise;
    }
    const port = this.options.port ?? DEFAULT_PORT;
    const timeoutMs = this.options.connectTimeoutMs ?? DEFAULT_CONNECT_TIMEOUT_MS;
    // A non-positive value is ambiguous/divergent across native platforms (Android's
    // Socket.connect treats 0 as "wait forever"; iOS's timer fires almost immediately) — reject
    // it here rather than let either platform's divergent interpretation reach the printer.
    if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) {
      throw new RangeError(`connectTimeoutMs must be a positive number (got ${timeoutMs}).`);
    }

    this.connectPromise = this.native.connect(this.options.host, port, timeoutMs).catch((cause: unknown) => {
      mapNativeError(cause, 'connect');
    });
    return this.connectPromise.finally(() => {
      this.connectPromise = null;
    });
  }

  async disconnect(): Promise<void> {
    if (!this.native.isConnected()) {
      return;
    }
    await this.native.disconnect();
    // Explicit disconnect: notify locally, reason omitted — native guarantees it will NOT also
    // invoke setOnDisconnectListener for this call (see Tcp.nitro.ts).
    this.disconnectHandlers.forEach(handler => handler());
  }

  async write(data: Uint8Array): Promise<void> {
    if (!this.native.isConnected()) {
      throw new ConnectionError('Cannot write: TCP connection is not connected.');
    }
    const buffer = data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength) as ArrayBuffer;
    try {
      await this.native.write(buffer);
    } catch (cause) {
      mapNativeError(cause, 'write');
    }
  }

  onDisconnect(handler: (reason?: string) => void): Unsubscribe {
    this.disconnectHandlers.add(handler);
    return () => this.disconnectHandlers.delete(handler);
  }

  onData(handler: (data: Uint8Array) => void): Unsubscribe {
    this.dataHandlers.add(handler);
    return () => this.dataHandlers.delete(handler);
  }
}
