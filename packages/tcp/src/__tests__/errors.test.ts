import { PrinterError } from '@super-printer/core';
import { TcpNativeError } from '../errors';

describe('TcpNativeError', () => {
  it('is a PrinterError named TcpNativeError', () => {
    const error = new TcpNativeError('boom');
    expect(error).toBeInstanceOf(PrinterError);
    expect(error).toBeInstanceOf(Error);
    expect(error.name).toBe('TcpNativeError');
    expect(error.message).toBe('boom');
  });

  it('preserves an optional cause for debugging', () => {
    const cause = new Error('underlying native error');
    const error = new TcpNativeError('native failure', cause);
    expect(error.cause).toBe(cause);
  });
});
