export { TcpPrinterConnection } from './TcpPrinterConnection';
export type { TcpConnectionOptions } from './TcpPrinterConnection';

export { TcpNativeError } from './errors';

// Deliberately NOT exported: Tcp.nitro.ts's raw HybridObject interface and native/* platform
// accessors — implementation detail. App code should only ever touch TcpPrinterConnection and
// the error classes above.
