import type { SystemPrintModule } from '../../system-print-module.nitro';

jest.mock('../../native/get-system-print-module', () => ({
  getSystemPrintModule: jest.fn(),
}));

import { act } from 'react-test-renderer';
import { getSystemPrintModule } from '../../native/get-system-print-module';
import { useSystemPrint } from '../../hooks';
import { renderHook } from './test-utils';

function createFakeModule(): SystemPrintModule {
  return {
    printPdf: jest.fn().mockResolvedValue(undefined),
    printImage: jest.fn().mockResolvedValue(undefined),
    printHtml: jest.fn().mockResolvedValue(undefined),
  } as unknown as SystemPrintModule;
}

describe('useSystemPrint', () => {
  beforeEach(() => {
    (getSystemPrintModule as jest.Mock).mockReset();
  });

  it('starts idle, and returns to idle after a successful printPdf()', async () => {
    const fakeModule = createFakeModule();
    (getSystemPrintModule as jest.Mock).mockReturnValue(fakeModule);
    const { result } = renderHook(() => useSystemPrint());
    expect(result.current.status).toBe('idle');

    await act(() => result.current.printPdf('file:///doc.pdf'));
    expect(result.current.status).toBe('idle');
    expect(result.current.error).toBeNull();
    expect(fakeModule.printPdf).toHaveBeenCalledWith('file:///doc.pdf', 'Document');
  });

  it('sets status to error and rethrows when the native call fails', async () => {
    const fakeModule = createFakeModule();
    (fakeModule.printImage as jest.Mock).mockRejectedValue(new Error('SYSPRINT_UNREADABLE_CONTENT: bad file'));
    (getSystemPrintModule as jest.Mock).mockReturnValue(fakeModule);
    const { result } = renderHook(() => useSystemPrint());

    let thrown: unknown;
    await act(async () => {
      await result.current.printImage('file:///bad.jpg').catch((err: unknown) => {
        thrown = err;
      });
    });
    expect(thrown).toBeInstanceOf(Error);
    expect(result.current.status).toBe('error');
    expect(result.current.error).toBeInstanceOf(Error);
  });

  it('printHtml() forwards a given jobName', async () => {
    const fakeModule = createFakeModule();
    (getSystemPrintModule as jest.Mock).mockReturnValue(fakeModule);
    const { result } = renderHook(() => useSystemPrint());

    await act(() => result.current.printHtml('<h1>Hi</h1>', { jobName: 'Invoice #42' }));
    expect(fakeModule.printHtml).toHaveBeenCalledWith('<h1>Hi</h1>', 'Invoice #42');
  });
});
