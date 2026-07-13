jest.mock('../../native/get-sunmi-printer-module', () => ({
  getSunmiPrinterModule: jest.fn(),
}));

import { act } from 'react';
import { useSunmiPrinter } from '../../hooks/use-sunmi-printer';
import { getSunmiPrinterModule } from '../../native/get-sunmi-printer-module';
import type { SunmiPrinterHandle } from '../../sunmi-printer-handle.nitro';
import type { SunmiPrinterModule } from '../../sunmi-printer-module.nitro';
import { renderHook } from './test-utils';

function createFakeHandle(id: string): SunmiPrinterHandle {
  return {
    id,
    lineApi: {},
    canvasApi: {},
    fileApi: {},
    queryApi: {},
    cashDrawerApi: {},
    lcdApi: {},
  } as unknown as SunmiPrinterHandle;
}

describe('useSunmiPrinter', () => {
  beforeEach(() => {
    (getSunmiPrinterModule as jest.Mock).mockReset();
  });

  it('surfaces the default printer, and stops discovery on unmount', () => {
    const handle = createFakeHandle('fake-printer-1');
    const stopDiscovery = jest.fn();
    const module = {
      startDiscovery: jest.fn((onDefault: (h: SunmiPrinterHandle) => void) => {
        onDefault(handle);
      }),
      stopDiscovery,
    } as unknown as SunmiPrinterModule;
    (getSunmiPrinterModule as jest.Mock).mockReturnValue(module);

    const { result, unmount } = renderHook(() => useSunmiPrinter());
    expect(result.current.printer?.id).toBe('fake-printer-1');
    expect(result.current.error).toBeNull();

    // The assertion that proves this hook is built on discover(), not on getDefaultPrinter(): merely
    // rendering a component must not pin the SDK binding open for the life of the process.
    unmount();
    expect(stopDiscovery).toHaveBeenCalledTimes(1);
  });

  it('updates when the print service reports a different printer', () => {
    let onDefault!: (handle: SunmiPrinterHandle) => void;
    const module = {
      startDiscovery: jest.fn((defaultCb: (h: SunmiPrinterHandle) => void) => {
        onDefault = defaultCb;
      }),
      stopDiscovery: jest.fn(),
    } as unknown as SunmiPrinterModule;
    (getSunmiPrinterModule as jest.Mock).mockReturnValue(module);

    const { result } = renderHook(() => useSunmiPrinter());
    expect(result.current.printer).toBeNull();

    act(() => onDefault(createFakeHandle('fake-printer-1')));
    expect(result.current.printer?.id).toBe('fake-printer-1');

    act(() => onDefault(createFakeHandle('fake-printer-2')));
    expect(result.current.printer?.id).toBe('fake-printer-2');
  });

  it('surfaces a synchronous start throw (e.g. PlatformNotSupportedError on iOS) as error', () => {
    (getSunmiPrinterModule as jest.Mock).mockImplementation(() => {
      throw new Error('platform not supported');
    });

    const { result } = renderHook(() => useSunmiPrinter());

    expect(result.current.error?.message).toBe('platform not supported');
    expect(result.current.printer).toBeNull();
  });
});
