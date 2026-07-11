import type { HybridObject } from 'react-native-nitro-modules';

/**
 * The single autolinked entry point (`NitroModules.createHybridObject('TcpConnection')`).
 * Wraps one raw TCP socket — iOS: `Network.framework`'s `NWConnection`; Android: `java.net.Socket`
 * + a background coroutine read loop. Unlike `SystemPrintModule`/`SunmiPrinterModule`, this is
 * NOT accessed through a cached module-level singleton getter: every `createHybridObject` call
 * produces a fresh native socket wrapper, because a TCP connection is a stateful per-instance
 * resource (an app may legitimately hold two simultaneous connections to two different printers).
 * See `native/createTcpConnection.ts`.
 *
 * `TcpPrinterConnection` (the same-package `PrinterConnection` adapter) constructs exactly one of
 * these per instance and registers `setOnDataListener`/`setOnDisconnectListener` exactly once, in
 * its constructor — never per `connect()` call.
 *
 * Every rejection/throw from this interface's methods is a plain `Error` whose `.message` is
 * prefixed `"TCP_<CODE>: ..."` (see `android/.../TcpErrors.kt` / `ios/TcpErrors.swift`) — the
 * same-package `internal/mapNativeError.ts` is the single place that turns that back into a
 * `@super-printer/core` error class.
 *
 * NOTE for implementers: Nitro maps TS `number` to Kotlin/Swift `Double`, not `Int` — `port` and
 * `connectTimeoutMs` arrive as `Double` on both native sides and must be explicitly converted
 * (`.toInt()` / `Int(port)`) before use in `InetSocketAddress`/`NWEndpoint.Port`.
 */
export interface TcpConnection extends HybridObject<{ ios: 'swift'; android: 'kotlin' }> {
  /**
   * Opens a raw TCP socket to `host:port`. Resolves once the socket is fully connected — iOS:
   * `NWConnection` state reaches `.ready`; Android: `Socket.connect(SocketAddress, timeoutMs)`
   * returns without throwing — and a background read loop has been started so `onData` can fire
   * before the caller does anything else.
   *
   * `connectTimeoutMs` bounds only the connect phase, not the connection's lifetime afterward.
   * Calling `connect()` while a socket is already open on this instance is a defensive no-op
   * (resolves immediately) — the JS adapter is expected to guard this via `isConnected()` before
   * ever reaching native, so this path should only be hit by a genuine race.
   *
   * Rejects with `TCP_CONNECTION_REFUSED` (nothing listening on that host:port),
   * `TCP_HOST_UNREACHABLE` (no route / DNS failure), `TCP_TIMEOUT` (didn't connect within
   * `connectTimeoutMs`), or `TCP_NATIVE` (anything else, e.g. an invalid port number).
   */
  connect(host: string, port: number, connectTimeoutMs: number): Promise<void>;

  /**
   * Closes the socket. Idempotent — resolves immediately if already disconnected. Guaranteed to
   * NOT invoke the `setOnDisconnectListener` callback for this call (that callback is reserved
   * for *unsolicited* drops only) — the JS adapter notifies its own `onDisconnect` handlers
   * directly once this Promise resolves.
   */
  disconnect(): Promise<void>;

  /**
   * Synchronous, live socket state — the single source of truth `TcpPrinterConnection.isConnected()`
   * delegates straight to (see design note in `TcpPrinterConnection.ts`). Never throws.
   */
  isConnected(): boolean;

  /**
   * Writes raw bytes to the socket. Rejects `TCP_NOT_CONNECTED` if not currently connected,
   * `TCP_WRITE_FAILED` if the OS write itself fails (broken pipe / socket reset mid-write).
   */
  write(data: ArrayBuffer): Promise<void>;

  /**
   * Registers the single data-received callback for this instance's lifetime — fires repeatedly,
   * once per chunk read off the socket (NOT once per `write()` the remote peer made; TCP is a
   * byte stream, chunk boundaries are not preserved). Calling this again replaces the previous
   * callback; `TcpPrinterConnection` calls this exactly once, in its constructor, and fans a
   * single native callback out to a JS-side `Set` of subscriber handlers itself.
   */
  setOnDataListener(onData: (data: ArrayBuffer) => void): void;

  /**
   * Registers the single unsolicited-disconnect callback for this instance's lifetime — fires
   * ONLY when the socket drops for a reason native didn't itself initiate (remote FIN/RST, a
   * read/write I/O error, network loss). Never fires as a result of this object's own
   * `disconnect()` call. `reason` is always a non-empty `"TCP_<CODE>: ..."`-prefixed string.
   */
  setOnDisconnectListener(onDisconnect: (reason: string) => void): void;
}
