import { mapNativeError } from '../internal/map-native-error';
import { SunmiCapabilityError, SunmiConnectionError, SunmiError, SunmiNativeError, SunmiPrintJobError } from '../errors';

function catchError(fn: () => void): unknown {
  try {
    fn();
  } catch (error) {
    return error;
  }
  throw new Error('expected function to throw');
}

/**
 * These branches mirror the "SUNMI_<CODE>: message" convention every native Kotlin call in
 * this package throws (see `android/.../SunmiErrors.kt`) — pure string-in/error-instance-out,
 * fully deterministic without any native code.
 */
describe('mapNativeError', () => {
  it('maps SUNMI_NOT_CONNECTED to SunmiConnectionError', () => {
    expect(() => mapNativeError(new Error('SUNMI_NOT_CONNECTED: Print service disconnected'))).toThrow(
      SunmiConnectionError,
    );
  });

  it('maps SUNMI_UNSUPPORTED to SunmiCapabilityError', () => {
    expect(() => mapNativeError(new Error('SUNMI_UNSUPPORTED: Unsupported function'))).toThrow(SunmiCapabilityError);
  });

  it('maps SUNMI_JOB_FAILED to SunmiPrintJobError with a parsed resultCode', () => {
    const error = catchError(() => mapNativeError(new Error('SUNMI_JOB_FAILED: resultCode=-2 message=paper jam')));
    expect(error).toBeInstanceOf(SunmiPrintJobError);
    expect((error as SunmiPrintJobError).resultCode).toBe(-2);
  });

  it('falls back to SunmiNativeError for an unrecognized message', () => {
    expect(() => mapNativeError(new Error('something unexpected'))).toThrow(SunmiNativeError);
  });

  it('passes an already-classified SunmiError straight through unchanged', () => {
    const original = new SunmiCapabilityError('already classified');
    const error = catchError(() => mapNativeError(original));
    expect(error).toBe(original);
  });

  it('handles a non-Error thrown value', () => {
    expect(() => mapNativeError('a plain string failure')).toThrow(SunmiNativeError);
  });

  it('every produced error is a SunmiError', () => {
    const messages = [
      'SUNMI_NOT_CONNECTED: x',
      'SUNMI_UNSUPPORTED: x',
      'SUNMI_JOB_FAILED: resultCode=-1 message=x',
      'unrecognized',
    ];
    for (const message of messages) {
      const error = catchError(() => mapNativeError(new Error(message)));
      expect(error).toBeInstanceOf(SunmiError);
    }
  });
});
