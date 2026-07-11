import { ConnectionError, WriteError } from '@super-printer/core';
import type { TcpConnection } from '../Tcp.nitro';

jest.mock('../native/createTcpConnection', () => ({
  createTcpConnection: jest.fn(),
}));

import { createTcpConnection } from '../native/createTcpConnection';
import { TcpPrinterConnection } from '../TcpPrinterConnection';

interface FakeNativeConnection extends TcpConnection {
  __connected: boolean;
  __emitData: (data: ArrayBuffer) => void;
  __emitDisconnect: (reason: string) => void;
}

function createFakeNative(): FakeNativeConnection {
  let connected = false;
  let dataListener: ((data: ArrayBuffer) => void) | undefined;
  let disconnectListener: ((reason: string) => void) | undefined;

  return {
    connect: jest.fn(async () => {
      connected = true;
    }),
    disconnect: jest.fn(async () => {
      connected = false;
    }),
    isConnected: jest.fn(() => connected),
    write: jest.fn(async () => {}),
    setOnDataListener: jest.fn((onData: (data: ArrayBuffer) => void) => {
      dataListener = onData;
    }),
    setOnDisconnectListener: jest.fn((onDisconnect: (reason: string) => void) => {
      disconnectListener = onDisconnect;
    }),
    get __connected() {
      return connected;
    },
    set __connected(value: boolean) {
      connected = value;
    },
    __emitData: data => dataListener?.(data),
    __emitDisconnect: reason => disconnectListener?.(reason),
  } as unknown as FakeNativeConnection;
}

describe('TcpPrinterConnection', () => {
  beforeEach(() => {
    (createTcpConnection as jest.Mock).mockReset();
  });

  it('type is "tcp"', () => {
    const fake = createFakeNative();
    (createTcpConnection as jest.Mock).mockReturnValue(fake);
    expect(new TcpPrinterConnection({ host: '127.0.0.1' }).type).toBe('tcp');
  });

  it('registers setOnDataListener/setOnDisconnectListener exactly once, in the constructor', () => {
    const fake = createFakeNative();
    (createTcpConnection as jest.Mock).mockReturnValue(fake);
    const connection = new TcpPrinterConnection({ host: '127.0.0.1' });

    expect(fake.setOnDataListener).toHaveBeenCalledTimes(1);
    expect(fake.setOnDisconnectListener).toHaveBeenCalledTimes(1);

    void connection.connect();
    void connection.disconnect();

    expect(fake.setOnDataListener).toHaveBeenCalledTimes(1);
    expect(fake.setOnDisconnectListener).toHaveBeenCalledTimes(1);
  });

  it('connect() defaults port to 9100 and forwards a 10s default timeout', async () => {
    const fake = createFakeNative();
    (createTcpConnection as jest.Mock).mockReturnValue(fake);
    await new TcpPrinterConnection({ host: '192.168.1.50' }).connect();
    expect(fake.connect).toHaveBeenCalledWith('192.168.1.50', 9100, 10_000);
  });

  it('connect() forwards a given port/connectTimeoutMs', async () => {
    const fake = createFakeNative();
    (createTcpConnection as jest.Mock).mockReturnValue(fake);
    await new TcpPrinterConnection({ host: '192.168.1.50', port: 9200, connectTimeoutMs: 5000 }).connect();
    expect(fake.connect).toHaveBeenCalledWith('192.168.1.50', 9200, 5000);
  });

  it.each([0, -1, NaN, Infinity])(
    'connect() rejects a non-positive/non-finite connectTimeoutMs (%p) instead of forwarding it to native',
    connectTimeoutMs => {
      const fake = createFakeNative();
      (createTcpConnection as jest.Mock).mockReturnValue(fake);
      expect(() => new TcpPrinterConnection({ host: '127.0.0.1', connectTimeoutMs }).connect()).toThrow(RangeError);
      expect(fake.connect).not.toHaveBeenCalled();
    },
  );

  it('connect() is a no-op when already connected', async () => {
    const fake = createFakeNative();
    fake.__connected = true;
    (createTcpConnection as jest.Mock).mockReturnValue(fake);
    await new TcpPrinterConnection({ host: '127.0.0.1' }).connect();
    expect(fake.connect).not.toHaveBeenCalled();
  });

  it('connect() coalesces concurrent callers onto a single in-flight native call', async () => {
    const fake = createFakeNative();
    (createTcpConnection as jest.Mock).mockReturnValue(fake);
    const connection = new TcpPrinterConnection({ host: '127.0.0.1' });

    const first = connection.connect();
    const second = connection.connect();
    await Promise.all([first, second]);

    expect(fake.connect).toHaveBeenCalledTimes(1);
  });

  it('connect() rejects via mapNativeError on a native rejection', async () => {
    const fake = createFakeNative();
    (fake.connect as jest.Mock).mockRejectedValue(new Error('TCP_CONNECTION_REFUSED: nope'));
    (createTcpConnection as jest.Mock).mockReturnValue(fake);

    await expect(new TcpPrinterConnection({ host: '127.0.0.1' }).connect()).rejects.toBeInstanceOf(ConnectionError);
  });

  it('isConnected() delegates directly to native.isConnected()', () => {
    const fake = createFakeNative();
    (createTcpConnection as jest.Mock).mockReturnValue(fake);
    const connection = new TcpPrinterConnection({ host: '127.0.0.1' });

    expect(connection.isConnected()).toBe(false);
    fake.__connected = true;
    expect(connection.isConnected()).toBe(true);
  });

  it('write() rejects with ConnectionError before connecting, without touching native', async () => {
    const fake = createFakeNative();
    (createTcpConnection as jest.Mock).mockReturnValue(fake);
    const connection = new TcpPrinterConnection({ host: '127.0.0.1' });

    await expect(connection.write(new Uint8Array([1, 2, 3]))).rejects.toBeInstanceOf(ConnectionError);
    expect(fake.write).not.toHaveBeenCalled();
  });

  it('write() converts Uint8Array to ArrayBuffer and forwards it to native', async () => {
    const fake = createFakeNative();
    fake.__connected = true;
    (createTcpConnection as jest.Mock).mockReturnValue(fake);
    const connection = new TcpPrinterConnection({ host: '127.0.0.1' });

    await connection.write(new Uint8Array([1, 2, 3]));

    expect(fake.write).toHaveBeenCalledTimes(1);
    const forwarded = (fake.write as jest.Mock).mock.calls[0][0] as ArrayBuffer;
    expect(new Uint8Array(forwarded)).toEqual(Uint8Array.from([1, 2, 3]));
  });

  it('write() wraps a native rejection as WriteError', async () => {
    const fake = createFakeNative();
    fake.__connected = true;
    (fake.write as jest.Mock).mockRejectedValue(new Error('TCP_WRITE_FAILED: broken pipe'));
    (createTcpConnection as jest.Mock).mockReturnValue(fake);

    await expect(new TcpPrinterConnection({ host: '127.0.0.1' }).write(new Uint8Array([1]))).rejects.toBeInstanceOf(
      WriteError,
    );
  });

  it('disconnect() is a no-op when already disconnected', async () => {
    const fake = createFakeNative();
    (createTcpConnection as jest.Mock).mockReturnValue(fake);
    await new TcpPrinterConnection({ host: '127.0.0.1' }).disconnect();
    expect(fake.disconnect).not.toHaveBeenCalled();
  });

  it('disconnect() calls native.disconnect() then notifies onDisconnect handlers with no reason', async () => {
    const fake = createFakeNative();
    fake.__connected = true;
    (createTcpConnection as jest.Mock).mockReturnValue(fake);
    const connection = new TcpPrinterConnection({ host: '127.0.0.1' });

    const received: (string | undefined)[] = [];
    connection.onDisconnect(reason => received.push(reason));

    await connection.disconnect();

    expect(fake.disconnect).toHaveBeenCalledTimes(1);
    expect(received).toEqual([undefined]);
  });

  it('an unsolicited native disconnect event notifies onDisconnect handlers with the given reason', () => {
    const fake = createFakeNative();
    (createTcpConnection as jest.Mock).mockReturnValue(fake);
    const connection = new TcpPrinterConnection({ host: '127.0.0.1' });

    const received: (string | undefined)[] = [];
    connection.onDisconnect(reason => received.push(reason));

    fake.__emitDisconnect('TCP_NOT_CONNECTED: connection closed by remote host');

    expect(received).toEqual(['TCP_NOT_CONNECTED: connection closed by remote host']);
  });

  it('onDisconnect()/onData() return an Unsubscribe that stops future notifications', () => {
    const fake = createFakeNative();
    (createTcpConnection as jest.Mock).mockReturnValue(fake);
    const connection = new TcpPrinterConnection({ host: '127.0.0.1' });

    const disconnectReceived: unknown[] = [];
    const unsubscribeDisconnect = connection.onDisconnect(reason => disconnectReceived.push(reason));
    unsubscribeDisconnect();
    fake.__emitDisconnect('TCP_NOT_CONNECTED: x');
    expect(disconnectReceived).toEqual([]);

    const dataReceived: Uint8Array[] = [];
    const unsubscribeData = connection.onData(data => dataReceived.push(data));
    unsubscribeData();
    fake.__emitData(Uint8Array.from([1, 2]).buffer);
    expect(dataReceived).toEqual([]);
  });

  it('onData() receives bytes converted from the native ArrayBuffer', () => {
    const fake = createFakeNative();
    (createTcpConnection as jest.Mock).mockReturnValue(fake);
    const connection = new TcpPrinterConnection({ host: '127.0.0.1' });

    const received: Uint8Array[] = [];
    connection.onData(data => received.push(data));

    fake.__emitData(Uint8Array.from([9, 8, 7]).buffer);

    expect(received).toEqual([Uint8Array.from([9, 8, 7])]);
  });

  it('two separate instances get fully independent native objects', () => {
    const fakeA = createFakeNative();
    const fakeB = createFakeNative();
    (createTcpConnection as jest.Mock).mockReturnValueOnce(fakeA).mockReturnValueOnce(fakeB);

    const connectionA = new TcpPrinterConnection({ host: 'a' });
    const connectionB = new TcpPrinterConnection({ host: 'b' });

    expect(createTcpConnection).toHaveBeenCalledTimes(2);

    const receivedA: Uint8Array[] = [];
    const receivedB: Uint8Array[] = [];
    connectionA.onData(data => receivedA.push(data));
    connectionB.onData(data => receivedB.push(data));

    fakeA.__emitData(Uint8Array.from([1]).buffer);

    expect(receivedA).toEqual([Uint8Array.from([1])]);
    expect(receivedB).toEqual([]);
  });
});
