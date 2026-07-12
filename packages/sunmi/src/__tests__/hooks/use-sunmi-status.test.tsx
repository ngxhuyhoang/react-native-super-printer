import { act } from 'react-test-renderer';
import type { SunmiPrinter } from '../../sunmi-printer';
import type { SunmiPrinterStatus } from '../../types';
import { useSunmiStatus } from '../../hooks/use-sunmi-status';
import { renderHook } from './test-utils';

function createFakePrinter(watchStatusImpl: SunmiPrinter['watchStatus']): SunmiPrinter {
  return { watchStatus: watchStatusImpl } as unknown as SunmiPrinter;
}

describe('useSunmiStatus', () => {
  it('returns a null status when printer is null', () => {
    const { result } = renderHook(() => useSunmiStatus(null, 1000));
    expect(result.current.status).toBeNull();
    expect(result.current.error).toBeNull();
  });

  it('subscribes to printer.watchStatus and reflects onChange calls, unsubscribing on unmount', () => {
    let capturedOnChange: ((status: SunmiPrinterStatus) => void) | undefined;
    const unsubscribe = jest.fn();
    const printer = createFakePrinter(((_intervalMs, onChange) => {
      capturedOnChange = onChange;
      return unsubscribe;
    }) as SunmiPrinter['watchStatus']);

    const { result, unmount } = renderHook(() => useSunmiStatus(printer, 1000));
    act(() => capturedOnChange?.('ready'));
    expect(result.current.status).toBe('ready');

    unmount();
    expect(unsubscribe).toHaveBeenCalledTimes(1);
  });

  it('reflects onError calls from watchStatus', () => {
    let capturedOnError: ((error: unknown) => void) | undefined;
    const printer = createFakePrinter(((_intervalMs, _onChange, onError) => {
      capturedOnError = onError;
      return () => {};
    }) as SunmiPrinter['watchStatus']);

    const { result } = renderHook(() => useSunmiStatus(printer, 1000));
    act(() => capturedOnError?.(new Error('boom')));
    expect(result.current.error?.message).toBe('boom');
  });
});
