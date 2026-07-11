jest.mock('../../native/getSunmiPrinterModule', () => ({
  getSunmiPrinterModule: jest.fn(),
}));

import { getSunmiPrinterModule } from '../../native/getSunmiPrinterModule';
import { useSunmiPrinterDiscovery } from '../../hooks/useSunmiPrinterDiscovery';
import type { SunmiPrinterHandle } from '../../SunmiPrinterHandle.nitro';
import type { SunmiPrinterModule } from '../../SunmiPrinterModule.nitro';
import { renderHook } from './testUtils';

function createFakeHandle(id: string): SunmiPrinterHandle {
  return {
    id,
    lineApi: {},
    canvasApi: {},
    fileApi: {},
    queryApi: {},
    cashDrawerApi: {},
    lcdApi: {},
    commandApi: {},
  } as unknown as SunmiPrinterHandle;
}

describe('useSunmiPrinterDiscovery', () => {
  beforeEach(() => {
    (getSunmiPrinterModule as jest.Mock).mockReset();
  });

  it('surfaces onDefaultPrinter/onPrinters as state, and stops discovery on unmount', () => {
    const handle = createFakeHandle('fake-printer-1');
    const stopDiscovery = jest.fn();
    const module = {
      startDiscovery: jest.fn(
        (onDefault: (h: SunmiPrinterHandle) => void, onPrinters: (hs: SunmiPrinterHandle[]) => void) => {
          onDefault(handle);
          onPrinters([handle]);
        },
      ),
      stopDiscovery,
    } as unknown as SunmiPrinterModule;
    (getSunmiPrinterModule as jest.Mock).mockReturnValue(module);

    const { result, unmount } = renderHook(() => useSunmiPrinterDiscovery());
    expect(result.current.defaultPrinter?.id).toBe('fake-printer-1');
    expect(result.current.printers).toHaveLength(1);
    expect(result.current.error).toBeNull();

    unmount();
    expect(stopDiscovery).toHaveBeenCalledTimes(1);
  });

  it('surfaces a synchronous start() throw (e.g. PlatformNotSupportedError on iOS) as error', () => {
    (getSunmiPrinterModule as jest.Mock).mockImplementation(() => {
      throw new Error('platform not supported');
    });

    const { result } = renderHook(() => useSunmiPrinterDiscovery());
    expect(result.current.error?.message).toBe('platform not supported');
    expect(result.current.defaultPrinter).toBeNull();
    expect(result.current.printers).toEqual([]);
  });
});
