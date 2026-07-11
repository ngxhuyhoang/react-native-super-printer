import { ConnectionError, PlatformNotSupportedError, PrinterError, TimeoutError, WriteError } from '../errors';

describe('PrinterError hierarchy', () => {
  it.each([
    [ConnectionError, 'ConnectionError'],
    [PlatformNotSupportedError, 'PlatformNotSupportedError'],
    [WriteError, 'WriteError'],
    [TimeoutError, 'TimeoutError'],
  ])('%p is a PrinterError named %s', (ErrorClass, name) => {
    const error = new ErrorClass('boom');
    expect(error).toBeInstanceOf(PrinterError);
    expect(error).toBeInstanceOf(Error);
    expect(error.name).toBe(name);
    expect(error.message).toBe('boom');
  });

  it('preserves an optional cause for debugging', () => {
    const cause = new Error('underlying socket error');
    const error = new ConnectionError('failed to connect', cause);
    expect(error.cause).toBe(cause);
  });
});
