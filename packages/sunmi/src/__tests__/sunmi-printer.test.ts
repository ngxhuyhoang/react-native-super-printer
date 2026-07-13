jest.mock('../native/get-sunmi-printer-module', () => ({
  getSunmiPrinterModule: jest.fn(),
}));

import { SunmiConnectionError, SunmiPlatformNotSupportedError } from '../errors';
import { getSunmiPrinterModule } from '../native/get-sunmi-printer-module';
import { SunmiPrinter } from '../sunmi-printer';
import type { SunmiPrinterHandle } from '../sunmi-printer-handle.nitro';
import type { SunmiPrinterModule } from '../sunmi-printer-module.nitro';

function createFakeHandle(id = 'fake-printer-1'): SunmiPrinterHandle {
  return {
    id,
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

interface DeferredModule extends SunmiPrinterModule {
  emitDefault: (handle: SunmiPrinterHandle) => void;
  emitPrinters: (handles: SunmiPrinterHandle[]) => void;
}

/** Captures the native callbacks instead of firing them, so a test can drive the print service by
 *  hand — the real SDK answers asynchronously, whereas `createFakeModule` reports its printer
 *  synchronously from inside `startDiscovery` (the SDK's warm path). */
function createDeferredModule(): DeferredModule {
  let onDefault: ((handle: SunmiPrinterHandle) => void) | undefined;
  let onPrinters: ((handles: SunmiPrinterHandle[]) => void) | undefined;

  return {
    startDiscovery: jest.fn(
      (defaultCb: (h: SunmiPrinterHandle) => void, printersCb: (hs: SunmiPrinterHandle[]) => void) => {
        onDefault = defaultCb;
        onPrinters = printersCb;
      },
    ),
    stopDiscovery: jest.fn(),
    emitDefault: (handle: SunmiPrinterHandle) => onDefault?.(handle),
    emitPrinters: (handles: SunmiPrinterHandle[]) => onPrinters?.(handles),
  } as unknown as DeferredModule;
}

function throwUnsupported(): never {
  throw new SunmiPlatformNotSupportedError('Sunmi is Android-only.');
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

    it('the Promise-returning statics reject, rather than throwing synchronously, on an unsupported platform', async () => {
      (getSunmiPrinterModule as jest.Mock).mockImplementation(throwUnsupported);

      await expect(SunmiPrinter.setDensity('p100')).rejects.toBeInstanceOf(SunmiPlatformNotSupportedError);
      await expect(SunmiPrinter.openSystemSettings('type')).rejects.toBeInstanceOf(SunmiPlatformNotSupportedError);
    });
  });

  describe('getDefaultPrinter & shutdown', () => {
    beforeEach(() => {
      (getSunmiPrinterModule as jest.Mock).mockReset();
    });

    it('resolves with the default printer, starting native discovery once', async () => {
      const module = createFakeModule(createFakeHandle());
      (getSunmiPrinterModule as jest.Mock).mockReturnValue(module);

      const printer = await SunmiPrinter.getDefaultPrinter();

      expect(printer).toBeInstanceOf(SunmiPrinter);
      expect(printer.id).toBe('fake-printer-1');
      expect(module.startDiscovery).toHaveBeenCalledTimes(1);
    });

    it('resolves once the print service answers asynchronously', async () => {
      const module = createDeferredModule();
      (getSunmiPrinterModule as jest.Mock).mockReturnValue(module);

      const pending = SunmiPrinter.getDefaultPrinter();
      module.emitDefault(createFakeHandle());

      await expect(pending).resolves.toBeInstanceOf(SunmiPrinter);
    });

    it('two concurrent calls share one native discovery and resolve to the same instance', async () => {
      const module = createDeferredModule();
      (getSunmiPrinterModule as jest.Mock).mockReturnValue(module);

      const both = Promise.all([SunmiPrinter.getDefaultPrinter(), SunmiPrinter.getDefaultPrinter()]);
      module.emitDefault(createFakeHandle());
      const [first, second] = await both;

      expect(module.startDiscovery).toHaveBeenCalledTimes(1);
      expect(first).toBe(second);
    });

    it('a second call resolves from cache without re-starting discovery', async () => {
      const module = createFakeModule(createFakeHandle());
      (getSunmiPrinterModule as jest.Mock).mockReturnValue(module);

      const first = await SunmiPrinter.getDefaultPrinter();
      const second = await SunmiPrinter.getDefaultPrinter();

      expect(second).toBe(first);
      expect(module.startDiscovery).toHaveBeenCalledTimes(1);
    });

    it('holds the binding open, so a later discover() unsubscribe cannot destroy it', async () => {
      const module = createFakeModule(createFakeHandle());
      (getSunmiPrinterModule as jest.Mock).mockReturnValue(module);

      await SunmiPrinter.getDefaultPrinter();
      const unsubscribe = SunmiPrinter.discover({});
      unsubscribe();

      // Without the keepalive this would call PrinterSdk.destroy() and kill the printer we just
      // handed the caller.
      expect(module.stopDiscovery).not.toHaveBeenCalled();
    });

    it('shares one native listener with discover(), which keeps receiving updates afterwards', async () => {
      const module = createDeferredModule();
      (getSunmiPrinterModule as jest.Mock).mockReturnValue(module);

      const onPrinters = jest.fn();
      SunmiPrinter.discover({ onPrinters });

      const pending = SunmiPrinter.getDefaultPrinter();
      module.emitDefault(createFakeHandle());
      await pending;

      // The regression this guards: PrinterSdk keeps ONE listener field and silently overwrites it,
      // so a second startDiscovery would have killed the discover() caller's callbacks for good.
      expect(module.startDiscovery).toHaveBeenCalledTimes(1);

      module.emitPrinters([createFakeHandle('fake-printer-1'), createFakeHandle('fake-printer-2')]);
      expect(onPrinters).toHaveBeenCalledTimes(1);
      expect(onPrinters.mock.calls[0][0]).toHaveLength(2);
    });

    it('replays the already-known printer to a discover() that subscribes late', () => {
      const module = createFakeModule(createFakeHandle());
      (getSunmiPrinterModule as jest.Mock).mockReturnValue(module);

      SunmiPrinter.discover({}); // starts discovery; the fake reports its printer synchronously
      const onDefaultPrinter = jest.fn();
      SunmiPrinter.discover({ onDefaultPrinter });

      expect(onDefaultPrinter).toHaveBeenCalledWith(expect.any(SunmiPrinter));
      expect(module.startDiscovery).toHaveBeenCalledTimes(1);
    });

    it('re-pushing the same printer id yields a FRESH printer wrapping the FRESH native handle', () => {
      const module = createDeferredModule();
      (getSunmiPrinterModule as jest.Mock).mockReturnValue(module);

      const seen: SunmiPrinter[] = [];
      SunmiPrinter.discover({ onDefaultPrinter: printer => seen.push(printer) });

      const first = createFakeHandle('fake-printer-1');
      const second = createFakeHandle('fake-printer-1'); // same printerId, brand-new native Printer
      module.emitDefault(first);
      module.emitDefault(second);

      // Tempting to cache wrappers by printerId so React identity stays stable across re-pushes. It
      // would be a bug: a re-push means the SDK re-bound to the print service, and PrinterSdk$Printer
      // caches each api impl with the service binder captured at construction — so the first handle is
      // now DEAD. The newest handle is the only live one, and that's what must reach the caller.
      expect(seen).toHaveLength(2);
      expect(seen[0]).not.toBe(seen[1]);
      expect(seen[1]!.id).toBe('fake-printer-1');
    });

    it('the cached fast path hands back the LATEST printer, not the first one seen', async () => {
      const module = createDeferredModule();
      (getSunmiPrinterModule as jest.Mock).mockReturnValue(module);

      const pending = SunmiPrinter.getDefaultPrinter();
      module.emitDefault(createFakeHandle());
      const first = await pending;

      module.emitDefault(createFakeHandle()); // the print service re-bound; `first` is now dead
      const afterRebind = await SunmiPrinter.getDefaultPrinter();

      expect(afterRebind).not.toBe(first);
    });

    it('rejects with SunmiConnectionError when the print service never reports a printer', async () => {
      jest.useFakeTimers();
      try {
        const module = createDeferredModule();
        (getSunmiPrinterModule as jest.Mock).mockReturnValue(module);

        const rejects = expect(SunmiPrinter.getDefaultPrinter()).rejects.toBeInstanceOf(SunmiConnectionError);
        jest.advanceTimersByTime(5_000);
        await rejects;
      } finally {
        jest.useRealTimers();
      }
    });

    it('rejects with RangeError for a non-positive or non-finite timeoutMs, without starting discovery', async () => {
      const module = createFakeModule(createFakeHandle());
      (getSunmiPrinterModule as jest.Mock).mockReturnValue(module);

      await expect(SunmiPrinter.getDefaultPrinter({ timeoutMs: 0 })).rejects.toBeInstanceOf(RangeError);
      await expect(SunmiPrinter.getDefaultPrinter({ timeoutMs: -1 })).rejects.toBeInstanceOf(RangeError);
      await expect(SunmiPrinter.getDefaultPrinter({ timeoutMs: Number.NaN })).rejects.toBeInstanceOf(RangeError);
      await expect(
        SunmiPrinter.getDefaultPrinter({ timeoutMs: Number.POSITIVE_INFINITY }),
      ).rejects.toBeInstanceOf(RangeError);

      expect(module.startDiscovery).not.toHaveBeenCalled();
    });

    it('a timeout leaves discovery running, so a retry resolves without re-binding', async () => {
      jest.useFakeTimers();
      try {
        const module = createDeferredModule();
        (getSunmiPrinterModule as jest.Mock).mockReturnValue(module);

        const rejects = expect(SunmiPrinter.getDefaultPrinter({ timeoutMs: 50 })).rejects.toBeInstanceOf(
          SunmiConnectionError,
        );
        jest.advanceTimersByTime(50);
        await rejects;

        // Tearing down here would call PrinterSdk.destroy() on a bind that may still be in flight,
        // making the retry strictly less likely to succeed than doing nothing.
        expect(module.stopDiscovery).not.toHaveBeenCalled();

        const retry = SunmiPrinter.getDefaultPrinter({ timeoutMs: 50 });
        module.emitDefault(createFakeHandle());

        await expect(retry).resolves.toBeInstanceOf(SunmiPrinter);
        expect(module.startDiscovery).toHaveBeenCalledTimes(1);
      } finally {
        jest.useRealTimers();
      }
    });

    it('never falls back to the first printer in the list when there is no default', async () => {
      jest.useFakeTimers();
      try {
        const module = createDeferredModule();
        (getSunmiPrinterModule as jest.Mock).mockReturnValue(module);

        const rejects = expect(SunmiPrinter.getDefaultPrinter({ timeoutMs: 50 })).rejects.toThrow(
          /reported 2 printer\(s\) so far/,
        );
        // The built-in printer appears in this list under a DIFFERENT id and route than the default
        // (`SI_<serial>` vs `Sunmi_<serial>`), so printers[0] is a different printer, not a substitute.
        module.emitPrinters([createFakeHandle('SI_abc'), createFakeHandle('lan-printer')]);
        jest.advanceTimersByTime(50);
        await rejects;
      } finally {
        jest.useRealTimers();
      }
    });

    it('rejects rather than throwing synchronously on an unsupported platform', async () => {
      (getSunmiPrinterModule as jest.Mock).mockImplementation(throwUnsupported);

      let pending!: Promise<SunmiPrinter>;
      expect(() => {
        pending = SunmiPrinter.getDefaultPrinter();
      }).not.toThrow();

      await expect(pending).rejects.toBeInstanceOf(SunmiPlatformNotSupportedError);
    });

    it('shutdown() releases the binding, and a later getDefaultPrinter() re-binds from scratch', async () => {
      const module = createFakeModule(createFakeHandle());
      (getSunmiPrinterModule as jest.Mock).mockReturnValue(module);

      await SunmiPrinter.getDefaultPrinter();
      SunmiPrinter.shutdown();
      expect(module.stopDiscovery).toHaveBeenCalledTimes(1);

      await expect(SunmiPrinter.getDefaultPrinter()).resolves.toBeInstanceOf(SunmiPrinter);
      expect(module.startDiscovery).toHaveBeenCalledTimes(2);
    });

    it('shutdown() rejects an in-flight getDefaultPrinter() immediately', async () => {
      const module = createDeferredModule();
      (getSunmiPrinterModule as jest.Mock).mockReturnValue(module);

      const pending = SunmiPrinter.getDefaultPrinter({ timeoutMs: 60_000 });
      SunmiPrinter.shutdown();

      await expect(pending).rejects.toBeInstanceOf(SunmiConnectionError);
      expect(module.stopDiscovery).toHaveBeenCalledTimes(1);
    });

    it('shutdown() is a safe no-op with nothing started, and on an unsupported platform', () => {
      const module = createFakeModule(createFakeHandle());
      (getSunmiPrinterModule as jest.Mock).mockReturnValue(module);

      expect(() => SunmiPrinter.shutdown()).not.toThrow();
      expect(module.stopDiscovery).not.toHaveBeenCalled();

      (getSunmiPrinterModule as jest.Mock).mockImplementation(throwUnsupported);
      expect(() => SunmiPrinter.shutdown()).not.toThrow();
    });

    it("discover()'s unsubscribe is idempotent", () => {
      const module = createFakeModule(createFakeHandle());
      (getSunmiPrinterModule as jest.Mock).mockReturnValue(module);

      const unsubscribe = SunmiPrinter.discover({});
      unsubscribe();
      unsubscribe();

      expect(module.stopDiscovery).toHaveBeenCalledTimes(1);
    });

    it("a stale discover() unsubscribe from before a shutdown() cannot tear down the new session", () => {
      const module = createFakeModule(createFakeHandle());
      (getSunmiPrinterModule as jest.Mock).mockReturnValue(module);

      const staleUnsubscribe = SunmiPrinter.discover({});
      SunmiPrinter.shutdown();
      expect(module.stopDiscovery).toHaveBeenCalledTimes(1);

      SunmiPrinter.discover({}); // a fresh session against the same module
      staleUnsubscribe();

      expect(module.stopDiscovery).toHaveBeenCalledTimes(1);
    });
  });
});
