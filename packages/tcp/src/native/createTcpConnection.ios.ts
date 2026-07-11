import { NitroModules } from 'react-native-nitro-modules';
import type { TcpConnection } from '../Tcp.nitro';

/**
 * Deliberately NOT a cached singleton (unlike `getSystemPrintModule`/`getSunmiPrinterModule`) — a
 * TCP connection is a stateful per-instance resource (one socket), and an app may reasonably hold
 * two simultaneous `TcpPrinterConnection` instances to two different printers. Every call creates
 * a fresh native HybridObject; `TcpPrinterConnection`'s constructor calls this exactly once per
 * JS instance and holds the result for its own lifetime.
 */
export function createTcpConnection(): TcpConnection {
  return NitroModules.createHybridObject<TcpConnection>('TcpConnection');
}
