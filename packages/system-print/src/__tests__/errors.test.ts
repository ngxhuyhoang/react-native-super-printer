import {
  SystemPrintError,
  SystemPrintNativeError,
  SystemPrintPresentationError,
  SystemPrintResourceError,
} from '../errors';

describe('system-print error hierarchy', () => {
  it.each([
    [SystemPrintResourceError, 'SystemPrintResourceError'],
    [SystemPrintPresentationError, 'SystemPrintPresentationError'],
    [SystemPrintNativeError, 'SystemPrintNativeError'],
  ])('%p is a SystemPrintError named %s', (ErrorClass, name) => {
    const error = new ErrorClass('boom');
    expect(error).toBeInstanceOf(SystemPrintError);
    expect(error).toBeInstanceOf(Error);
    expect(error.name).toBe(name);
    expect(error.message).toBe('boom');
  });

  it('is itself instantiable as a plain base error', () => {
    const error = new SystemPrintError('boom');
    expect(error).toBeInstanceOf(SystemPrintError);
    expect(error).toBeInstanceOf(Error);
    expect(error.name).toBe('SystemPrintError');
    expect(error.message).toBe('boom');
  });

  it('preserves an optional cause for debugging', () => {
    const cause = new Error('underlying native error');
    const error = new SystemPrintError('native failure', cause);
    expect(error.cause).toBe(cause);
  });
});
