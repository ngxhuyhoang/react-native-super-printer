import { acquireDiscoverySession, releaseDiscoverySession } from './internal/discoverySession';
import { getSunmiPrinterModule } from './native/getSunmiPrinterModule';
import { mapNativeError } from './internal/mapNativeError';
import { SunmiConnectionError } from './errors';
import type { Unsubscribe } from './types';
import type { SunmiPrinterHandle } from './SunmiPrinterHandle.nitro';

export type SunmiConnectionMode = 'escpos' | 'tspl' | 'zpl';

export interface SunmiConnectionOptions {
  /** Which raw command set `write()` sends: `sendEscCommand`, `sendTsplCommand`, or `sendZplCommand`.
   *  Defaults to `'escpos'`. */
  mode?: SunmiConnectionMode;
  /**
   * How long `connect()` waits for the first discovered printer before rejecting with
   * `SunmiConnectionError`. Sunmi's SDK documents no native timeout for `getPrinter`, so this is
   * a client-side safety net.
   */
  connectTimeoutMs?: number;
}

const DEFAULT_CONNECT_TIMEOUT_MS = 10_000;
const DEFAULT_MODE: SunmiConnectionMode = 'escpos';

/**
 * Adapts Sunmi's PrinterX discovery/session lifecycle + raw command passthrough to a standalone
 * connect/write/disconnect surface, usable directly:
 * ```ts
 * const connection = new SunmiConnection(); // mode defaults to 'escpos'
 * await connection.connect();
 * await connection.write(escposBytes);
 * ```
 *
 * `connect()`/`disconnect()`/`isConnected()` map onto Sunmi's bind/discover/destroy lifecycle,
 * NOT a socket:
 * - `connect()` starts printer discovery and resolves on the first result (either the default
 *   printer or the first entry of the full printer list, whichever callback fires first).
 * - `disconnect()` stops discovery (tears down the SDK binding).
 * - `onDisconnect`'s handler only ever fires after an explicit `disconnect()` call — there is no
 *   documented unsolicited "service died" signal in this SDK surface, unlike a real socket
 *   transport. If the underlying AIDL binder dies mid-write, that surfaces as a `SunmiWriteError`
 *   from the next `write()` call instead.
 */
export class SunmiConnection {
  readonly type = 'sunmi' as const;

  private handle: SunmiPrinterHandle | null = null;
  private readonly disconnectHandlers = new Set<(reason?: string) => void>();
  private connectPromise: Promise<void> | null = null;
  private writeQueue: Promise<void> = Promise.resolve();

  constructor(private readonly options: SunmiConnectionOptions = {}) {}

  isConnected(): boolean {
    return this.handle !== null;
  }

  connect(): Promise<void> {
    if (this.handle !== null) {
      return Promise.resolve();
    }
    if (this.connectPromise) {
      return this.connectPromise;
    }
    this.connectPromise = this.startDiscovery().finally(() => {
      this.connectPromise = null;
    });
    return this.connectPromise;
  }

  private startDiscovery(): Promise<void> {
    const module = getSunmiPrinterModule(); // throws SunmiPlatformNotSupportedError on iOS, synchronously
    const timeoutMs = this.options.connectTimeoutMs ?? DEFAULT_CONNECT_TIMEOUT_MS;

    return new Promise<void>((resolve, reject) => {
      let settled = false;
      const timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        // Otherwise native discovery keeps running forever with no way to stop it: `this.handle`
        // stays null, so `disconnect()`'s `if (this.handle === null) return` guard means this
        // session is never torn down, and a later connect() stacks a second startDiscovery() on
        // top of it against the shared PrinterSdk singleton.
        releaseDiscoverySession(module);
        reject(new SunmiConnectionError(`Sunmi printer discovery did not resolve within ${timeoutMs}ms.`));
      }, timeoutMs);

      const resolveOnce = (handle: SunmiPrinterHandle) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        this.handle = handle;
        resolve();
      };

      try {
        module.startDiscovery(
          defaultPrinter => resolveOnce(defaultPrinter),
          printers => {
            const first = printers[0];
            if (first) resolveOnce(first);
          },
        );
        // Only acquire once startDiscovery has returned without throwing — a synchronous throw
        // means no native session was actually established, so there is nothing to release later.
        acquireDiscoverySession(module);
      } catch (cause) {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          try {
            mapNativeError(cause, 'connect');
          } catch (mapped) {
            reject(mapped as Error);
          }
        }
      }
    });
  }

  async disconnect(): Promise<void> {
    if (this.handle === null) {
      return;
    }
    releaseDiscoverySession(getSunmiPrinterModule());
    this.handle = null;
    this.disconnectHandlers.forEach(handler => handler());
  }

  write(data: Uint8Array): Promise<void> {
    const next = this.writeQueue.then(() => this.performWrite(data));
    this.writeQueue = next.catch(() => {});
    return next;
  }

  private async performWrite(data: Uint8Array): Promise<void> {
    if (this.handle === null) {
      throw new SunmiConnectionError('Cannot write: Sunmi connection is not connected.');
    }
    const buffer = data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength) as ArrayBuffer;
    try {
      switch (this.options.mode ?? DEFAULT_MODE) {
        case 'tspl':
          await this.handle.commandApi.sendTsplCommand(buffer);
          break;
        case 'zpl':
          await this.handle.commandApi.sendZplCommand(buffer);
          break;
        default:
          await this.handle.commandApi.sendEscCommand(buffer);
      }
    } catch (cause) {
      mapNativeError(cause, 'write');
    }
  }

  onDisconnect(handler: (reason?: string) => void): Unsubscribe {
    this.disconnectHandlers.add(handler);
    return () => this.disconnectHandlers.delete(handler);
  }

  // No `onData` — SunmiCommandApi is send-only, there is no printer -> app byte stream in this
  // API surface.
}
