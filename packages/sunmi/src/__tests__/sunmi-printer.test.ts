jest.mock('../native/get-sunmi-printer-module', () => ({
  getSunmiPrinterModule: jest.fn(),
}));

import { SunmiConnectionError } from '../errors';
import { getSunmiPrinterModule } from '../native/get-sunmi-printer-module';
import { SunmiPrinter } from '../sunmi-printer';
import type { SunmiPrinterHandle } from '../sunmi-printer-handle.nitro';
import type { SunmiPrinterModule } from '../sunmi-printer-module.nitro';

function createFakeHandle(): SunmiPrinterHandle {
  return {
    id: 'fake-printer-1',
    lineApi: {
      initLine: jest.fn().mockResolvedValue(undefined),
      addText: jest.fn().mockResolvedValue(undefined),
      printText: jest.fn().mockResolvedValue(undefined),
      printTexts: jest.fn().mockResolvedValue(undefined),
      printBarCode: jest.fn().mockResolvedValue(undefined),
      printQrCode: jest.fn().mockResolvedValue(undefined),
      printBitmap: jest.fn().mockResolvedValue(undefined),
      printDividingLine: jest.fn().mockResolvedValue(undefined),
      autoOut: jest.fn().mockResolvedValue(undefined),
      enableTransMode: jest.fn().mockResolvedValue(undefined),
      printTrans: jest.fn().mockResolvedValue(undefined),
    },
    canvasApi: {
      initCanvas: jest.fn().mockResolvedValue(undefined),
      renderText: jest.fn().mockResolvedValue(undefined),
      renderBarCode: jest.fn().mockResolvedValue(undefined),
      renderQrCode: jest.fn().mockResolvedValue(undefined),
      renderBitmap: jest.fn().mockResolvedValue(undefined),
      renderArea: jest.fn().mockResolvedValue(undefined),
      printCanvas: jest.fn().mockResolvedValue(undefined),
    },
    fileApi: {
      printFile: jest.fn().mockResolvedValue(undefined),
    },
    queryApi: {
      getStatus: jest.fn().mockResolvedValue('ready'),
      getInfo: jest.fn().mockResolvedValue('58mm'),
      getAccessoryInfo: jest.fn().mockResolvedValue(null),
    },
    commandApi: {
      sendEscCommand: jest.fn().mockResolvedValue(undefined),
      sendTsplCommand: jest.fn().mockResolvedValue(undefined),
      sendZplCommand: jest.fn().mockResolvedValue(undefined),
    },
    cashDrawerApi: {
      open: jest.fn().mockResolvedValue(undefined),
      isOpen: jest.fn().mockResolvedValue(false),
    },
    lcdApi: {
      config: jest.fn().mockResolvedValue(undefined),
      showText: jest.fn().mockResolvedValue(undefined),
      showTexts: jest.fn().mockResolvedValue(undefined),
      showBitmap: jest.fn().mockResolvedValue(undefined),
      showDigital: jest.fn().mockResolvedValue(undefined),
    },
  } as unknown as SunmiPrinterHandle;
}

function createFakeModule(handle: SunmiPrinterHandle): SunmiPrinterModule {
  return {
    startDiscovery: jest.fn((onDefaultPrinter: (h: SunmiPrinterHandle) => void) => {
      onDefaultPrinter(handle);
    }),
    stopDiscovery: jest.fn(),
    setLogging: jest.fn(),
    startSettings: jest.fn().mockResolvedValue(true),
    setDensity: jest.fn().mockResolvedValue(undefined),
    setFontType: jest.fn().mockResolvedValue(undefined),
    setSpeed: jest.fn().mockResolvedValue(undefined),
    setAlert: jest.fn().mockResolvedValue(undefined),
    setBootAlert: jest.fn().mockResolvedValue(undefined),
  } as unknown as SunmiPrinterModule;
}

describe('SunmiPrinter', () => {
  it('id delegates to the underlying handle', () => {
    const handle = createFakeHandle();
    const printer = new SunmiPrinter(handle);
    expect(printer.id).toBe('fake-printer-1');
  });

  it('getStatus()/getInfo() delegate to queryApi', async () => {
    const handle = createFakeHandle();
    const printer = new SunmiPrinter(handle);

    await expect(printer.getStatus()).resolves.toBe('ready');
    await expect(printer.getInfo('paper')).resolves.toBe('58mm');
    expect(handle.queryApi.getInfo).toHaveBeenCalledWith('paper');
  });

  it('printColumns throws RangeError before touching native when array lengths mismatch', async () => {
    const handle = createFakeHandle();
    const printer = new SunmiPrinter(handle);

    expect(() => printer.printColumns(['a', 'b'], [1])).toThrow(RangeError);
    expect(handle.lineApi.printTexts).not.toHaveBeenCalled();
  });

  it('printCanvas throws RangeError for copies < 1, without touching native', () => {
    const handle = createFakeHandle();
    const printer = new SunmiPrinter(handle);

    expect(() => printer.printCanvas(0)).toThrow(RangeError);
    expect(handle.canvasApi.printCanvas).not.toHaveBeenCalled();
  });

  it('lcdShowDigital throws RangeError for a too-long string, without touching native', () => {
    const handle = createFakeHandle();
    const printer = new SunmiPrinter(handle);

    expect(() => printer.lcdShowDigital('12345678')).toThrow(RangeError);
    expect(handle.lcdApi.showDigital).not.toHaveBeenCalled();
  });

  it('lcdWakeAndInit sequences wake then init', async () => {
    const handle = createFakeHandle();
    const printer = new SunmiPrinter(handle);

    await printer.lcdWakeAndInit();
    const calls = (handle.lcdApi.config as jest.Mock).mock.calls.map(call => call[0]);
    expect(calls).toEqual(['wake', 'init']);
  });

  it('transaction() sequences enableTransMode(true) -> body -> printTrans -> enableTransMode(false)', async () => {
    const handle = createFakeHandle();
    const printer = new SunmiPrinter(handle);
    const calls: string[] = [];
    (handle.lineApi.enableTransMode as jest.Mock).mockImplementation(async (enable: boolean) => {
      calls.push(enable ? 'enable' : 'disable');
    });
    (handle.lineApi.printTrans as jest.Mock).mockImplementation(async () => {
      calls.push('printTrans');
    });

    await printer.transaction(async () => {
      calls.push('body');
    });

    expect(calls).toEqual(['enable', 'body', 'printTrans', 'disable']);
  });

  it('transaction() still disables transaction mode when body() throws', async () => {
    const handle = createFakeHandle();
    const printer = new SunmiPrinter(handle);

    await expect(
      printer.transaction(async () => {
        throw new Error('boom');
      }),
    ).rejects.toThrow('boom');

    expect(handle.lineApi.enableTransMode).toHaveBeenNthCalledWith(1, true);
    expect(handle.lineApi.enableTransMode).toHaveBeenNthCalledWith(2, false);
    expect(handle.lineApi.printTrans).not.toHaveBeenCalled();
  });

  it('propagates a native rejection through mapNativeError', async () => {
    const handle = createFakeHandle();
    (handle.queryApi.getStatus as jest.Mock).mockRejectedValue(new Error('SUNMI_NOT_CONNECTED: not bound'));
    const printer = new SunmiPrinter(handle);

    await expect(printer.getStatus()).rejects.toBeInstanceOf(SunmiConnectionError);
  });

  it('watchStatus only calls onChange when the status actually changes', async () => {
    jest.useFakeTimers();
    try {
      const handle = createFakeHandle();
      (handle.queryApi.getStatus as jest.Mock)
        .mockResolvedValueOnce('ready')
        .mockResolvedValueOnce('ready')
        .mockResolvedValueOnce('errPaperOut');
      const printer = new SunmiPrinter(handle);
      const onChange = jest.fn();

      const unsubscribe = printer.watchStatus(10, onChange);
      for (let i = 0; i < 3; i++) {
        jest.advanceTimersByTime(10);
        await Promise.resolve();
        await Promise.resolve();
      }
      unsubscribe();

      expect(onChange).toHaveBeenNthCalledWith(1, 'ready');
      expect(onChange).toHaveBeenNthCalledWith(2, 'errPaperOut');
      expect(onChange).toHaveBeenCalledTimes(2);
    } finally {
      jest.useRealTimers();
    }
  });

  it('watchStatus reports a failed poll to onError instead of an unhandled rejection', async () => {
    jest.useFakeTimers();
    try {
      const handle = createFakeHandle();
      (handle.queryApi.getStatus as jest.Mock).mockRejectedValue(new Error('SUNMI_NOT_CONNECTED: not bound'));
      const printer = new SunmiPrinter(handle);
      const onChange = jest.fn();
      const onError = jest.fn();

      const unsubscribe = printer.watchStatus(10, onChange, onError);
      jest.advanceTimersByTime(10);
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();
      unsubscribe();

      expect(onChange).not.toHaveBeenCalled();
      expect(onError).toHaveBeenCalledTimes(1);
      expect(onError).toHaveBeenCalledWith(expect.any(SunmiConnectionError));
    } finally {
      jest.useRealTimers();
    }
  });

  describe('image methods (printImage/renderImage/lcdShowImage)', () => {
    const originalFetch = global.fetch;
    const bytes = new Uint8Array([1, 2, 3]).buffer;

    beforeEach(() => {
      global.fetch = jest
        .fn()
        .mockResolvedValue({ arrayBuffer: () => Promise.resolve(bytes) }) as unknown as typeof fetch;
    });

    afterEach(() => {
      global.fetch = originalFetch;
    });

    it('printImage fetches the given URI and forwards the resolved bytes to lineApi.printBitmap', async () => {
      const handle = createFakeHandle();
      const printer = new SunmiPrinter(handle);

      await printer.printImage('file:///tmp/photo.jpg');

      expect(global.fetch).toHaveBeenCalledWith('file:///tmp/photo.jpg');
      expect(handle.lineApi.printBitmap).toHaveBeenCalledWith(bytes, undefined);
    });

    it('renderImage fetches the given URI and forwards the resolved bytes to canvasApi.renderBitmap', async () => {
      const handle = createFakeHandle();
      const printer = new SunmiPrinter(handle);

      await printer.renderImage('content://media/external/images/media/1');

      expect(global.fetch).toHaveBeenCalledWith('content://media/external/images/media/1');
      expect(handle.canvasApi.renderBitmap).toHaveBeenCalledWith(bytes, undefined);
    });

    it('lcdShowImage fetches the given URI and forwards the resolved bytes to lcdApi.showBitmap', async () => {
      const handle = createFakeHandle();
      const printer = new SunmiPrinter(handle);

      await printer.lcdShowImage('https://example.com/logo.png');

      expect(global.fetch).toHaveBeenCalledWith('https://example.com/logo.png');
      expect(handle.lcdApi.showBitmap).toHaveBeenCalledWith(bytes);
    });

    it('printImage propagates a fetch failure without touching native', async () => {
      global.fetch = jest.fn().mockRejectedValue(new Error('not found')) as unknown as typeof fetch;
      const handle = createFakeHandle();
      const printer = new SunmiPrinter(handle);

      await expect(printer.printImage('file:///missing.jpg')).rejects.toThrow('not found');
      expect(handle.lineApi.printBitmap).not.toHaveBeenCalled();
    });
  });

  describe('static discovery & device settings', () => {
    beforeEach(() => {
      (getSunmiPrinterModule as jest.Mock).mockReset();
    });

    it('discover() invokes onDefaultPrinter/onPrinters with SunmiPrinter instances', () => {
      const handle = createFakeHandle();
      const module = {
        startDiscovery: jest.fn(
          (onDefault: (h: SunmiPrinterHandle) => void, onPrinters: (hs: SunmiPrinterHandle[]) => void) => {
            onDefault(handle);
            onPrinters([handle]);
          },
        ),
        stopDiscovery: jest.fn(),
      } as unknown as SunmiPrinterModule;
      (getSunmiPrinterModule as jest.Mock).mockReturnValue(module);

      const onDefaultPrinter = jest.fn();
      const onPrinters = jest.fn();
      SunmiPrinter.discover({ onDefaultPrinter, onPrinters });

      expect(onDefaultPrinter).toHaveBeenCalledWith(expect.any(SunmiPrinter));
      expect(onDefaultPrinter.mock.calls[0][0].id).toBe('fake-printer-1');
      expect(onPrinters).toHaveBeenCalledWith([expect.any(SunmiPrinter)]);
    });

    it('discover() returns an unsubscribe that stops the native discovery session', () => {
      const handle = createFakeHandle();
      const module = createFakeModule(handle);
      (getSunmiPrinterModule as jest.Mock).mockReturnValue(module);

      const unsubscribe = SunmiPrinter.discover({});
      expect(module.stopDiscovery).not.toHaveBeenCalled();

      unsubscribe();
      expect(module.stopDiscovery).toHaveBeenCalledTimes(1);
    });

    it('setLogging() forwards enabled/tag to the native module', () => {
      const handle = createFakeHandle();
      const module = createFakeModule(handle);
      (getSunmiPrinterModule as jest.Mock).mockReturnValue(module);

      SunmiPrinter.setLogging(true, '[tag]');
      expect(module.setLogging).toHaveBeenCalledWith(true, '[tag]');
    });

    it('openSystemSettings() resolves with the native result', async () => {
      const handle = createFakeHandle();
      const module = createFakeModule(handle);
      (getSunmiPrinterModule as jest.Mock).mockReturnValue(module);

      await expect(SunmiPrinter.openSystemSettings('type')).resolves.toBe(true);
      expect(module.startSettings).toHaveBeenCalledWith('type');
    });

    it('setDensity()/setFontType()/setSpeed()/setAlert()/setBootAlert() resolve on success', async () => {
      const handle = createFakeHandle();
      const module = createFakeModule(handle);
      (getSunmiPrinterModule as jest.Mock).mockReturnValue(module);

      await expect(SunmiPrinter.setDensity('p100')).resolves.toBeUndefined();
      await expect(SunmiPrinter.setFontType('default')).resolves.toBeUndefined();
      await expect(SunmiPrinter.setSpeed('low')).resolves.toBeUndefined();
      await expect(SunmiPrinter.setAlert(true)).resolves.toBeUndefined();
      await expect(SunmiPrinter.setBootAlert(false)).resolves.toBeUndefined();

      expect(module.setDensity).toHaveBeenCalledWith('p100');
      expect(module.setFontType).toHaveBeenCalledWith('default');
      expect(module.setSpeed).toHaveBeenCalledWith('low');
      expect(module.setAlert).toHaveBeenCalledWith(true);
      expect(module.setBootAlert).toHaveBeenCalledWith(false);
    });

    it('setSpeed() rejects via mapNativeError on a native failure (e.g. non-financial hardware)', async () => {
      const handle = createFakeHandle();
      const module = createFakeModule(handle);
      (module.setSpeed as jest.Mock).mockRejectedValue(new Error('SUNMI_UNSUPPORTED: Unsupported function'));
      (getSunmiPrinterModule as jest.Mock).mockReturnValue(module);

      await expect(SunmiPrinter.setSpeed('low')).rejects.toThrow();
    });
  });
});
