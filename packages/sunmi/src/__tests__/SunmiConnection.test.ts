import { ConnectionError, TimeoutError, WriteError } from '@super-printer/core';
import type { SunmiPrinterHandle } from '../SunmiPrinterHandle.nitro';
import type { SunmiPrinterModule } from '../SunmiPrinterModule.nitro';
import { SunmiCapabilityError } from '../errors';

jest.mock('../native/getSunmiPrinterModule', () => ({
  getSunmiPrinterModule: jest.fn(),
}));

import { getSunmiPrinterModule } from '../native/getSunmiPrinterModule';
import { SunmiConnection } from '../SunmiConnection';
import { SunmiPrinterDiscovery } from '../SunmiPrinterDiscovery';

function createFakeHandle(): SunmiPrinterHandle {
  return {
    id: 'fake-printer-1',
    lineApi: {} as SunmiPrinterHandle['lineApi'],
    canvasApi: {} as SunmiPrinterHandle['canvasApi'],
    fileApi: {} as SunmiPrinterHandle['fileApi'],
    queryApi: {} as SunmiPrinterHandle['queryApi'],
    cashDrawerApi: {} as SunmiPrinterHandle['cashDrawerApi'],
    lcdApi: {} as SunmiPrinterHandle['lcdApi'],
    commandApi: {
      sendEscCommand: jest.fn().mockResolvedValue(undefined),
      sendTsplCommand: jest.fn().mockResolvedValue(undefined),
      sendZplCommand: jest.fn().mockResolvedValue(undefined),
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
    startSettings: jest.fn(),
    setDensity: jest.fn(),
    setFontType: jest.fn(),
    setSpeed: jest.fn(),
    setAlert: jest.fn(),
    setBootAlert: jest.fn(),
  } as unknown as SunmiPrinterModule;
}

describe('SunmiConnection', () => {
  beforeEach(() => {
    (getSunmiPrinterModule as jest.Mock).mockReset();
  });

  it('type is "sunmi"', () => {
    const connection = new SunmiConnection({ mode: 'escpos' });
    expect(connection.type).toBe('sunmi');
  });

  it('connect() resolves once startDiscovery calls onDefaultPrinter, and isConnected() becomes true', async () => {
    const handle = createFakeHandle();
    (getSunmiPrinterModule as jest.Mock).mockReturnValue(createFakeModule(handle));

    const connection = new SunmiConnection({ mode: 'escpos' });
    expect(connection.isConnected()).toBe(false);
    await connection.connect();
    expect(connection.isConnected()).toBe(true);
  });

  it('connect() resolves from onPrinters when onDefaultPrinter never fires', async () => {
    const handle = createFakeHandle();
    const module = {
      startDiscovery: jest.fn((_onDefault: unknown, onPrinters: (hs: SunmiPrinterHandle[]) => void) => {
        onPrinters([handle]);
      }),
      stopDiscovery: jest.fn(),
    } as unknown as SunmiPrinterModule;
    (getSunmiPrinterModule as jest.Mock).mockReturnValue(module);

    const connection = new SunmiConnection({ mode: 'escpos' });
    await connection.connect();
    expect(connection.isConnected()).toBe(true);
  });

  it('connect() rejects with TimeoutError if discovery never calls back', async () => {
    jest.useFakeTimers();
    try {
      const module = {
        startDiscovery: jest.fn(),
        stopDiscovery: jest.fn(),
      } as unknown as SunmiPrinterModule;
      (getSunmiPrinterModule as jest.Mock).mockReturnValue(module);

      const connection = new SunmiConnection({ mode: 'escpos', connectTimeoutMs: 50 });
      const assertion = expect(connection.connect()).rejects.toBeInstanceOf(TimeoutError);
      jest.advanceTimersByTime(50);
      await assertion;
    } finally {
      jest.useRealTimers();
    }
  });

  it('a timed-out connect() stops the native discovery session instead of leaving it running forever', async () => {
    jest.useFakeTimers();
    try {
      const module = {
        startDiscovery: jest.fn(),
        stopDiscovery: jest.fn(),
      } as unknown as SunmiPrinterModule;
      (getSunmiPrinterModule as jest.Mock).mockReturnValue(module);

      const connection = new SunmiConnection({ mode: 'escpos', connectTimeoutMs: 50 });
      const assertion = expect(connection.connect()).rejects.toBeInstanceOf(TimeoutError);
      jest.advanceTimersByTime(50);
      await assertion;

      expect(module.stopDiscovery).toHaveBeenCalledTimes(1);

      // A subsequent connect() must be able to start a fresh session — not stack a second one on
      // top of a still-running discovery.
      const handle = createFakeHandle();
      (module.startDiscovery as jest.Mock).mockImplementation((onDefault: (h: SunmiPrinterHandle) => void) => {
        onDefault(handle);
      });
      await connection.connect();
      expect(connection.isConnected()).toBe(true);
    } finally {
      jest.useRealTimers();
    }
  });

  it('connect() classifies a startDiscovery failure through mapNativeError instead of a hardcoded ConnectionError', async () => {
    const module = {
      startDiscovery: jest.fn(() => {
        throw new Error('SUNMI_UNSUPPORTED: Unsupported function');
      }),
      stopDiscovery: jest.fn(),
    } as unknown as SunmiPrinterModule;
    (getSunmiPrinterModule as jest.Mock).mockReturnValue(module);

    const connection = new SunmiConnection({ mode: 'escpos' });
    await expect(connection.connect()).rejects.toBeInstanceOf(SunmiCapabilityError);
  });

  it('SunmiConnection.disconnect() does not tear down a session SunmiPrinterDiscovery is still using', async () => {
    const handle = createFakeHandle();
    const module = createFakeModule(handle);
    (getSunmiPrinterModule as jest.Mock).mockReturnValue(module);

    const connection = new SunmiConnection({ mode: 'escpos' });
    await connection.connect();
    const unsubscribeDiscovery = SunmiPrinterDiscovery.start({});

    await connection.disconnect();
    expect(module.stopDiscovery).not.toHaveBeenCalled();

    unsubscribeDiscovery();
    expect(module.stopDiscovery).toHaveBeenCalledTimes(1);
  });

  it('write() rejects with ConnectionError when not connected, without touching the transport', async () => {
    const handle = createFakeHandle();
    (getSunmiPrinterModule as jest.Mock).mockReturnValue(createFakeModule(handle));

    const connection = new SunmiConnection({ mode: 'escpos' });
    await expect(connection.write(new Uint8Array([1]))).rejects.toBeInstanceOf(ConnectionError);
    expect(handle.commandApi.sendEscCommand).not.toHaveBeenCalled();
  });

  it('write() sends via sendEscCommand when mode is "escpos"', async () => {
    const handle = createFakeHandle();
    (getSunmiPrinterModule as jest.Mock).mockReturnValue(createFakeModule(handle));
    const connection = new SunmiConnection({ mode: 'escpos' });
    await connection.connect();

    await connection.write(new Uint8Array([1, 2, 3]));
    expect(handle.commandApi.sendEscCommand).toHaveBeenCalledTimes(1);
    expect(handle.commandApi.sendTsplCommand).not.toHaveBeenCalled();
  });

  it('write() sends via sendTsplCommand when mode is "tspl"', async () => {
    const handle = createFakeHandle();
    (getSunmiPrinterModule as jest.Mock).mockReturnValue(createFakeModule(handle));
    const connection = new SunmiConnection({ mode: 'tspl' });
    await connection.connect();

    await connection.write(new Uint8Array([1]));
    expect(handle.commandApi.sendTsplCommand).toHaveBeenCalledTimes(1);
    expect(handle.commandApi.sendEscCommand).not.toHaveBeenCalled();
  });

  it('write() sends via sendZplCommand when mode is "zpl"', async () => {
    const handle = createFakeHandle();
    (getSunmiPrinterModule as jest.Mock).mockReturnValue(createFakeModule(handle));
    const connection = new SunmiConnection({ mode: 'zpl' });
    await connection.connect();

    await connection.write(new Uint8Array([1]));
    expect(handle.commandApi.sendZplCommand).toHaveBeenCalledTimes(1);
  });

  it('write() wraps a native rejection as WriteError', async () => {
    const handle = createFakeHandle();
    (handle.commandApi.sendEscCommand as jest.Mock).mockRejectedValue(new Error('boom'));
    (getSunmiPrinterModule as jest.Mock).mockReturnValue(createFakeModule(handle));
    const connection = new SunmiConnection({ mode: 'escpos' });
    await connection.connect();

    await expect(connection.write(new Uint8Array([1]))).rejects.toBeInstanceOf(WriteError);
  });

  it('disconnect() stops discovery and flips isConnected() back to false', async () => {
    const handle = createFakeHandle();
    const module = createFakeModule(handle);
    (getSunmiPrinterModule as jest.Mock).mockReturnValue(module);
    const connection = new SunmiConnection({ mode: 'escpos' });
    await connection.connect();

    await connection.disconnect();
    expect(connection.isConnected()).toBe(false);
    expect(module.stopDiscovery).toHaveBeenCalledTimes(1);
  });

  it('onDisconnect handlers fire on an explicit disconnect() call', async () => {
    const handle = createFakeHandle();
    (getSunmiPrinterModule as jest.Mock).mockReturnValue(createFakeModule(handle));
    const connection = new SunmiConnection({ mode: 'escpos' });
    await connection.connect();

    const handler = jest.fn();
    connection.onDisconnect(handler);
    await connection.disconnect();
    expect(handler).toHaveBeenCalledTimes(1);
  });

  it('onDisconnect returns an unsubscribe that stops future notifications', async () => {
    const handle = createFakeHandle();
    (getSunmiPrinterModule as jest.Mock).mockReturnValue(createFakeModule(handle));
    const connection = new SunmiConnection({ mode: 'escpos' });
    await connection.connect();

    const handler = jest.fn();
    const unsubscribe = connection.onDisconnect(handler);
    unsubscribe();
    await connection.disconnect();
    expect(handler).not.toHaveBeenCalled();
  });
});
