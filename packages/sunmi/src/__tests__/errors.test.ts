import { PrinterError } from '@super-printer/core';
import { SunmiCapabilityError, SunmiNativeError, SunmiPrintJobError } from '../errors';

describe('sunmi error hierarchy', () => {
  it.each([
    [SunmiCapabilityError, 'SunmiCapabilityError'],
    [SunmiNativeError, 'SunmiNativeError'],
  ])('%p is a PrinterError named %s', (ErrorClass, name) => {
    const error = new ErrorClass('boom');
    expect(error).toBeInstanceOf(PrinterError);
    expect(error).toBeInstanceOf(Error);
    expect(error.name).toBe(name);
    expect(error.message).toBe('boom');
  });

  it('preserves an optional cause for debugging', () => {
    const cause = new Error('underlying native error');
    const error = new SunmiNativeError('native failure', cause);
    expect(error.cause).toBe(cause);
  });

  it('SunmiPrintJobError is a PrinterError carrying an optional resultCode', () => {
    const error = new SunmiPrintJobError('job failed', -3);
    expect(error).toBeInstanceOf(PrinterError);
    expect(error.name).toBe('SunmiPrintJobError');
    expect(error.resultCode).toBe(-3);
  });

  it('SunmiPrintJobError.resultCode is optional', () => {
    const error = new SunmiPrintJobError('job failed');
    expect(error.resultCode).toBeUndefined();
  });
});
