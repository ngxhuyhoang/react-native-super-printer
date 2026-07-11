import { ConnectionError } from '../errors';
import { Printer } from '../Printer';
import type { PrinterConnection } from '../PrinterConnection';

function createFakeConnection(): PrinterConnection & { writes: Uint8Array[] } {
  let connected = false;
  const writes: Uint8Array[] = [];
  return {
    type: 'tcp',
    writes,
    async connect() {
      connected = true;
    },
    async disconnect() {
      connected = false;
    },
    isConnected() {
      return connected;
    },
    async write(data: Uint8Array) {
      writes.push(data);
    },
    onDisconnect() {
      return () => {};
    },
  };
}

describe('Printer', () => {
  it('delegates connection lifecycle to the underlying connection', async () => {
    const connection = createFakeConnection();
    const printer = new Printer(connection);

    expect(printer.type).toBe('tcp');
    expect(printer.isConnected()).toBe(false);

    await printer.connect();
    expect(printer.isConnected()).toBe(true);

    await printer.disconnect();
    expect(printer.isConnected()).toBe(false);
  });

  it('rejects write() when not connected, without touching the transport', async () => {
    const connection = createFakeConnection();
    const printer = new Printer(connection);

    await expect(printer.write(new Uint8Array([1]))).rejects.toBeInstanceOf(ConnectionError);
    expect(connection.writes).toHaveLength(0);
  });

  it('serializes concurrent writes onto the transport in call order', async () => {
    const connection = createFakeConnection();
    await connection.connect();
    const printer = new Printer(connection);

    await Promise.all([
      printer.write(new Uint8Array([1])),
      printer.write(new Uint8Array([2])),
      printer.write(new Uint8Array([3])),
    ]);

    expect(connection.writes).toEqual([new Uint8Array([1]), new Uint8Array([2]), new Uint8Array([3])]);
  });

  it('does not let one failed write wedge the queue for later writes', async () => {
    const connection = createFakeConnection();
    await connection.connect();
    connection.write = jest.fn().mockRejectedValueOnce(new Error('socket closed')).mockResolvedValue(undefined);
    const printer = new Printer(connection);

    await expect(printer.write(new Uint8Array([1]))).rejects.toThrow('socket closed');
    await expect(printer.write(new Uint8Array([2]))).resolves.toBeUndefined();
  });

  it('falls back to a no-op unsubscribe when the connection has no onData', () => {
    const connection = createFakeConnection();
    const printer = new Printer(connection);

    const unsubscribe = printer.onData(() => {});
    expect(() => unsubscribe()).not.toThrow();
  });
});
