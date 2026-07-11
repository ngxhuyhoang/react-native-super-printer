import { act } from 'react-test-renderer';
import { ConnectionError } from '@super-printer/core';
import type { PrinterConnection } from '@super-printer/core';
import { usePrinter } from '../usePrinter';
import { renderHook } from './testUtils';

interface FakeConnection extends PrinterConnection {
  disconnectCalls: number;
  triggerDisconnect: (reason?: string) => void;
}

function createFakeConnection(connectImpl?: () => Promise<void>): FakeConnection {
  let connected = false;
  let disconnectHandler: ((reason?: string) => void) | undefined;
  const fake: FakeConnection = {
    type: 'tcp',
    disconnectCalls: 0,
    async connect() {
      if (connectImpl) await connectImpl();
      connected = true;
    },
    async disconnect() {
      fake.disconnectCalls++;
      connected = false;
    },
    isConnected() {
      return connected;
    },
    async write() {},
    onDisconnect(handler) {
      disconnectHandler = handler;
      return () => {
        if (disconnectHandler === handler) disconnectHandler = undefined;
      };
    },
    triggerDisconnect(reason) {
      disconnectHandler?.(reason);
    },
  };
  return fake;
}

/** Mirrors SunmiConnection on iOS: `connect()` throws synchronously, before any Promise exists. */
function createSyncThrowConnection(): PrinterConnection {
  return {
    type: 'sunmi',
    connect(): Promise<void> {
      throw new Error('platform not supported');
    },
    disconnect: async () => {},
    isConnected: () => false,
    write: async () => {},
    onDisconnect: () => () => {},
  };
}

describe('usePrinter', () => {
  it('returns idle/null when connection is null', () => {
    const { result } = renderHook(() => usePrinter(null));
    expect(result.current.printer).toBeNull();
    expect(result.current.status).toBe('idle');
    expect(result.current.error).toBeNull();
  });

  it('connect() transitions idle -> connected, disconnect() transitions back to idle', async () => {
    const connection = createFakeConnection();
    const { result } = renderHook(() => usePrinter(connection));
    expect(result.current.status).toBe('idle');

    await act(() => result.current.connect());
    expect(result.current.status).toBe('connected');
    expect(result.current.error).toBeNull();

    await act(() => result.current.disconnect());
    expect(result.current.status).toBe('idle');
    expect(connection.disconnectCalls).toBe(1);
  });

  it('a rejected connect() sets status to error and rethrows', async () => {
    const connection = createFakeConnection(() => Promise.reject(new Error('boom')));
    const { result } = renderHook(() => usePrinter(connection));

    let thrown: unknown;
    await act(async () => {
      await result.current.connect().catch((err: unknown) => {
        thrown = err;
      });
    });
    expect(thrown).toBeInstanceOf(Error);
    expect((thrown as Error).message).toBe('boom');
    expect(result.current.status).toBe('error');
    expect(result.current.error).toBeInstanceOf(Error);
  });

  it('a connect() that throws synchronously (e.g. Sunmi on iOS) is still caught into error state', async () => {
    const connection = createSyncThrowConnection();
    const { result } = renderHook(() => usePrinter(connection));

    let thrown: unknown;
    await act(async () => {
      await result.current.connect().catch((err: unknown) => {
        thrown = err;
      });
    });
    expect(thrown).toBeInstanceOf(Error);
    expect((thrown as Error).message).toBe('platform not supported');
    expect(result.current.status).toBe('error');
    expect(result.current.error?.message).toBe('platform not supported');
  });

  it('an unsolicited onDisconnect sets status to idle with a ConnectionError', async () => {
    const connection = createFakeConnection();
    const { result } = renderHook(() => usePrinter(connection));
    await act(() => result.current.connect());
    expect(result.current.status).toBe('connected');

    act(() => connection.triggerDisconnect('socket reset by peer'));
    expect(result.current.status).toBe('idle');
    expect(result.current.error).toBeInstanceOf(ConnectionError);
    expect(result.current.error?.message).toBe('socket reset by peer');
  });

  it('does not double-report the disconnect this hook itself just requested', async () => {
    const connection = createFakeConnection();
    // Simulate a transport (like SunmiConnection) that fires onDisconnect on its own explicit disconnect().
    const originalDisconnect = connection.disconnect.bind(connection);
    connection.disconnect = async () => {
      await originalDisconnect();
      connection.triggerDisconnect();
    };
    const { result } = renderHook(() => usePrinter(connection));
    await act(() => result.current.connect());

    await act(() => result.current.disconnect());
    expect(result.current.status).toBe('idle');
    expect(result.current.error).toBeNull();
  });

  it('on connection identity change, unsubscribes the old connection without disconnecting it', async () => {
    const connectionA = createFakeConnection();
    const connectionB = createFakeConnection();
    const { result, rerender } = renderHook(() => usePrinter(connectionA));
    await act(() => result.current.connect());
    expect(result.current.status).toBe('connected');

    rerender(() => usePrinter(connectionB));
    expect(connectionA.disconnectCalls).toBe(0);
    expect(result.current.status).toBe('idle');

    act(() => connectionA.triggerDisconnect('should be ignored, unsubscribed'));
    expect(result.current.status).toBe('idle');
    expect(result.current.error).toBeNull();
  });

  it('an in-flight connect() does not clobber status after the connection identity changes', async () => {
    let resolveConnectA: (() => void) | undefined;
    const connectionA = createFakeConnection(
      () =>
        new Promise<void>(resolve => {
          resolveConnectA = resolve;
        }),
    );
    const connectionB = createFakeConnection();
    const { result, rerender } = renderHook(() => usePrinter(connectionA));

    let connectSettled: Promise<void> | undefined;
    act(() => {
      connectSettled = result.current.connect();
    });
    expect(result.current.status).toBe('connecting');

    rerender(() => usePrinter(connectionB));
    expect(result.current.status).toBe('idle');

    await act(async () => {
      resolveConnectA?.();
      await connectSettled;
    });

    expect(result.current.status).toBe('idle');
    expect(result.current.printer?.isConnected()).toBe(false);
  });

  it('an in-flight disconnect() does not clobber status after the connection identity changes', async () => {
    // Rejects (rather than resolves) so a stale write would be observably different from B's
    // freshly-reset 'idle'/null state — a stale *resolution* would also set 'idle'/null, which
    // wouldn't distinguish "correctly skipped" from "clobbered but happened to match".
    const connectionA = createFakeConnection();
    const connectionB = createFakeConnection();
    const { result, rerender } = renderHook(() => usePrinter(connectionA));
    await act(() => result.current.connect());

    let rejectDisconnectA: ((err: Error) => void) | undefined;
    connectionA.disconnect = () =>
      new Promise<void>((_resolve, reject) => {
        rejectDisconnectA = reject;
      });

    let disconnectSettled: Promise<void> | undefined;
    act(() => {
      disconnectSettled = result.current.disconnect();
    });
    expect(result.current.status).toBe('disconnecting');

    rerender(() => usePrinter(connectionB));
    expect(result.current.status).toBe('idle');

    await act(async () => {
      rejectDisconnectA?.(new Error('stale disconnect failure'));
      await disconnectSettled?.catch(() => {});
    });

    expect(result.current.status).toBe('idle');
    expect(result.current.error).toBeNull();
  });
});
