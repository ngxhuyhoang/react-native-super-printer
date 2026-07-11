import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ConnectionError, Printer } from '@super-printer/core';
import type { PrinterConnection } from '@super-printer/core';

export type PrinterConnectionStatus = 'idle' | 'connecting' | 'connected' | 'disconnecting' | 'error';

export interface UsePrinterResult {
  /** Stable for as long as `connection`'s identity doesn't change; `null` iff `connection` is. */
  printer: Printer | null;
  status: PrinterConnectionStatus;
  /** The most recently reported failure — a failed connect/disconnect, or an unsolicited disconnect. */
  error: Error | null;
  connect: () => Promise<void>;
  disconnect: () => Promise<void>;
}

function toError(cause: unknown): Error {
  return cause instanceof Error ? cause : new Error(String(cause));
}

/**
 * Tracks connect/disconnect lifecycle and status for any `PrinterConnection` — works identically for
 * `@super-printer/tcp`'s `TcpPrinterConnection`, `@super-printer/sunmi`'s `SunmiConnection`, or any
 * future transport, since it only depends on `core`'s transport-agnostic contract.
 *
 * `connection` must be a stable/memoized instance — this hook does not auto-reconnect when a new
 * instance is passed, and does not auto-connect on mount or auto-disconnect on unmount/identity
 * change (it doesn't own the connection's lifecycle, only observes and drives it on request).
 */
export function usePrinter(connection: PrinterConnection | null | undefined): UsePrinterResult {
  const printer = useMemo(() => (connection ? new Printer(connection) : null), [connection]);
  const [status, setStatus] = useState<PrinterConnectionStatus>('idle');
  const [error, setError] = useState<Error | null>(null);
  // True while this hook's own `disconnect()` is in flight, so the `onDisconnect` subscription
  // below can tell an unsolicited drop (e.g. TCP socket reset) apart from the disconnect this hook
  // itself just requested (some transports, e.g. Sunmi, only ever fire `onDisconnect` for the latter).
  const disconnectingRef = useRef(false);
  // Always kept in sync with `printer`, read from `connect`/`disconnect`'s async continuations to
  // detect whether `connection`'s identity changed while they were in flight — without this, a
  // stale continuation would overwrite status/error for a connection this hook no longer renders.
  const printerRef = useRef(printer);
  printerRef.current = printer;

  useEffect(() => {
    disconnectingRef.current = false;
    if (!printer) {
      setStatus('idle');
      setError(null);
      return;
    }
    setStatus(printer.isConnected() ? 'connected' : 'idle');
    setError(null);
    return printer.onDisconnect(reason => {
      if (disconnectingRef.current) return;
      setStatus('idle');
      setError(new ConnectionError(reason ?? 'Printer disconnected unexpectedly.'));
    });
  }, [printer]);

  const connect = useCallback(async () => {
    if (!printer) return;
    setStatus('connecting');
    setError(null);
    try {
      await printer.connect();
      if (printerRef.current === printer) {
        setStatus('connected');
      }
    } catch (cause) {
      const err = toError(cause);
      if (printerRef.current === printer) {
        setStatus('error');
        setError(err);
      }
      throw err;
    }
  }, [printer]);

  const disconnect = useCallback(async () => {
    if (!printer) return;
    disconnectingRef.current = true;
    setStatus('disconnecting');
    try {
      await printer.disconnect();
      if (printerRef.current === printer) {
        setStatus('idle');
        setError(null);
      }
    } catch (cause) {
      const err = toError(cause);
      if (printerRef.current === printer) {
        setStatus('error');
        setError(err);
      }
      throw err;
    } finally {
      if (printerRef.current === printer) {
        disconnectingRef.current = false;
      }
    }
  }, [printer]);

  return { printer, status, error, connect, disconnect };
}
