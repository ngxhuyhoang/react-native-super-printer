export type PrinterConnectionType = 'tcp' | 'bluetooth-classic' | 'bluetooth-le' | 'sunmi';

export type Unsubscribe = () => void;

/**
 * Transport-agnostic contract every byte-stream transport (@super-printer/tcp,
 * /ble, /bluetooth-classic) implements. Deliberately excludes System Print,
 * which submits discrete OS print jobs rather than raw bytes over a connection.
 */
export interface PrinterConnection {
  readonly type: PrinterConnectionType;
  connect(): Promise<void>;
  disconnect(): Promise<void>;
  isConnected(): boolean;
  write(data: Uint8Array): Promise<void>;
  onDisconnect(handler: (reason?: string) => void): Unsubscribe;
  onData?(handler: (data: Uint8Array) => void): Unsubscribe;
}
