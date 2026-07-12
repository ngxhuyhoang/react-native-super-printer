import {
  SunmiCapabilityError,
  SunmiConnectionError,
  SunmiError,
  SunmiNativeError,
  SunmiPlatformNotSupportedError,
  SunmiPrintJobError,
  SunmiWriteError,
} from '../errors';

describe('sunmi error hierarchy', () => {
  it.each([
    [SunmiCapabilityError, 'SunmiCapabilityError'],
    [SunmiConnectionError, 'SunmiConnectionError'],
    [SunmiNativeError, 'SunmiNativeError'],
    [SunmiWriteError, 'SunmiWriteError'],
  ])('%p is a SunmiError named %s', (ErrorClass, name) => {
    const error = new ErrorClass('boom');
    expect(error).toBeInstanceOf(SunmiError);
    expect(error).toBeInstanceOf(Error);
    expect(error.name).toBe(name);
    expect(error.message).toBe('boom');
  });

  it('preserves an optional cause for debugging', () => {
    const cause = new Error('underlying native error');
    const error = new SunmiNativeError('native failure', cause);
    expect(error.cause).toBe(cause);
  });

  it('SunmiPrintJobError is a SunmiError carrying an optional resultCode', () => {
    const error = new SunmiPrintJobError('job failed', -3);
    expect(error).toBeInstanceOf(SunmiError);
    expect(error.name).toBe('SunmiPrintJobError');
    expect(error.resultCode).toBe(-3);
  });

  it('SunmiPrintJobError.resultCode is optional', () => {
    const error = new SunmiPrintJobError('job failed');
    expect(error.resultCode).toBeUndefined();
  });

  it('SunmiPlatformNotSupportedError is a SunmiError with no cause parameter', () => {
    const error = new SunmiPlatformNotSupportedError('iOS is not supported');
    expect(error).toBeInstanceOf(SunmiError);
    expect(error.name).toBe('SunmiPlatformNotSupportedError');
    expect(error.message).toBe('iOS is not supported');
  });
});
