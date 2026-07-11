import { ConnectionError, PrinterError, TimeoutError, WriteError } from '@super-printer/core';
import { mapNativeError } from '../internal/mapNativeError';
import { TcpNativeError } from '../errors';

function catchError(fn: () => void): unknown {
  try {
    fn();
  } catch (error) {
    return error;
  }
  throw new Error('expected function to throw');
}

describe('mapNativeError', () => {
  it.each(['TCP_CONNECTION_REFUSED', 'TCP_HOST_UNREACHABLE', 'TCP_NOT_CONNECTED'])(
    'maps %s to ConnectionError',
    (code) => {
      expect(() => mapNativeError(new Error(`${code}: detail`))).toThrow(ConnectionError);
    },
  );

  it('maps TCP_TIMEOUT to TimeoutError', () => {
    expect(() => mapNativeError(new Error('TCP_TIMEOUT: connect did not complete within 10000ms'))).toThrow(
      TimeoutError,
    );
  });

  it('maps TCP_WRITE_FAILED to WriteError', () => {
    expect(() => mapNativeError(new Error('TCP_WRITE_FAILED: broken pipe'))).toThrow(WriteError);
  });

  it('falls back to ConnectionError for an unrecognized message in the "connect" context', () => {
    expect(() => mapNativeError(new Error('something unexpected'), 'connect')).toThrow(ConnectionError);
  });

  it('falls back to WriteError for an unrecognized message in the "write" context', () => {
    expect(() => mapNativeError(new Error('something unexpected'), 'write')).toThrow(WriteError);
  });

  it('falls back to TcpNativeError for an unrecognized message outside connect/write contexts', () => {
    expect(() => mapNativeError(new Error('something unexpected'))).toThrow(TcpNativeError);
  });

  it('passes an already-classified PrinterError straight through unchanged', () => {
    const original = new ConnectionError('already classified');
    const error = catchError(() => mapNativeError(original));
    expect(error).toBe(original);
  });

  it('handles a non-Error thrown value', () => {
    expect(() => mapNativeError('a plain string failure')).toThrow(TcpNativeError);
  });

  it('every produced error is a PrinterError', () => {
    const messages = [
      'TCP_CONNECTION_REFUSED: x',
      'TCP_HOST_UNREACHABLE: x',
      'TCP_NOT_CONNECTED: x',
      'TCP_TIMEOUT: x',
      'TCP_WRITE_FAILED: x',
      'unrecognized',
    ];
    for (const message of messages) {
      const error = catchError(() => mapNativeError(new Error(message)));
      expect(error).toBeInstanceOf(PrinterError);
    }
  });
});
