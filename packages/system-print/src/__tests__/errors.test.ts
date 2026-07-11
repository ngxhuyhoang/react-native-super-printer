import { PrinterError } from '@super-printer/core';
import { SystemPrintError, SystemPrintPresentationError, SystemPrintResourceError } from '../errors';

describe('system-print error hierarchy', () => {
  it.each([
    [SystemPrintResourceError, 'SystemPrintResourceError'],
    [SystemPrintPresentationError, 'SystemPrintPresentationError'],
    [SystemPrintError, 'SystemPrintError'],
  ])('%p is a PrinterError named %s', (ErrorClass, name) => {
    const error = new ErrorClass('boom');
    expect(error).toBeInstanceOf(PrinterError);
    expect(error).toBeInstanceOf(Error);
    expect(error.name).toBe(name);
    expect(error.message).toBe('boom');
  });

  it('preserves an optional cause for debugging', () => {
    const cause = new Error('underlying native error');
    const error = new SystemPrintError('native failure', cause);
    expect(error.cause).toBe(cause);
  });
});
