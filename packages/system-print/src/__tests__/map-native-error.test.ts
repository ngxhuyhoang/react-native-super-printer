import { mapNativeError } from '../internal/map-native-error';
import {
  SystemPrintError,
  SystemPrintNativeError,
  SystemPrintPresentationError,
  SystemPrintResourceError,
} from '../errors';

function catchError(fn: () => void): unknown {
  try {
    fn();
  } catch (error) {
    return error;
  }
  throw new Error('expected function to throw');
}

/**
 * These branches mirror the "SYSPRINT_<CODE>: message" convention every native Swift/Kotlin
 * call in this package throws — pure string-in/error-instance-out, fully deterministic without
 * any native code.
 */
describe('mapNativeError', () => {
  it('maps SYSPRINT_UNREADABLE_CONTENT to SystemPrintResourceError', () => {
    expect(() => mapNativeError(new Error('SYSPRINT_UNREADABLE_CONTENT: not a valid PDF'))).toThrow(
      SystemPrintResourceError,
    );
  });

  it('maps SYSPRINT_FILE_NOT_FOUND to SystemPrintResourceError', () => {
    expect(() => mapNativeError(new Error('SYSPRINT_FILE_NOT_FOUND: file:///missing.pdf'))).toThrow(
      SystemPrintResourceError,
    );
  });

  it('maps SYSPRINT_INVALID_URI to SystemPrintResourceError', () => {
    expect(() => mapNativeError(new Error('SYSPRINT_INVALID_URI: http://example.com/doc.pdf'))).toThrow(
      SystemPrintResourceError,
    );
  });

  it('maps SYSPRINT_NO_ACTIVITY to SystemPrintPresentationError', () => {
    expect(() => mapNativeError(new Error('SYSPRINT_NO_ACTIVITY: no current Activity'))).toThrow(
      SystemPrintPresentationError,
    );
  });

  it('maps SYSPRINT_NO_VIEW_CONTROLLER to SystemPrintPresentationError', () => {
    expect(() => mapNativeError(new Error('SYSPRINT_NO_VIEW_CONTROLLER: no active window scene'))).toThrow(
      SystemPrintPresentationError,
    );
  });

  it('maps SYSPRINT_PRESENT_FAILED to SystemPrintPresentationError', () => {
    expect(() => mapNativeError(new Error('SYSPRINT_PRESENT_FAILED: popover could not be presented'))).toThrow(
      SystemPrintPresentationError,
    );
  });

  it('falls back to SystemPrintNativeError for an unrecognized message', () => {
    expect(() => mapNativeError(new Error('something unexpected'))).toThrow(SystemPrintNativeError);
  });

  it('passes an already-classified SystemPrintError straight through unchanged', () => {
    const original = new SystemPrintResourceError('already classified');
    const error = catchError(() => mapNativeError(original));
    expect(error).toBe(original);
  });

  it('handles a non-Error thrown value', () => {
    expect(() => mapNativeError('a plain string failure')).toThrow(SystemPrintError);
  });

  it('every produced error is a SystemPrintError', () => {
    const messages = [
      'SYSPRINT_UNREADABLE_CONTENT: x',
      'SYSPRINT_FILE_NOT_FOUND: x',
      'SYSPRINT_INVALID_URI: x',
      'SYSPRINT_NO_ACTIVITY: x',
      'SYSPRINT_NO_VIEW_CONTROLLER: x',
      'SYSPRINT_PRESENT_FAILED: x',
      'unrecognized',
    ];
    for (const message of messages) {
      const error = catchError(() => mapNativeError(new Error(message)));
      expect(error).toBeInstanceOf(SystemPrintError);
    }
  });
});
