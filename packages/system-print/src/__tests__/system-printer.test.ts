import type { SystemPrintModule } from '../system-print-module.nitro';

jest.mock('../native/get-system-print-module', () => ({
  getSystemPrintModule: jest.fn(),
}));

import { getSystemPrintModule } from '../native/get-system-print-module';
import { SystemPrinter } from '../system-printer';
import { SystemPrintResourceError } from '../errors';

function createFakeModule(): SystemPrintModule {
  return {
    printPdf: jest.fn().mockResolvedValue(undefined),
    printImage: jest.fn().mockResolvedValue(undefined),
    printHtml: jest.fn().mockResolvedValue(undefined),
  } as unknown as SystemPrintModule;
}

describe('SystemPrinter', () => {
  beforeEach(() => {
    (getSystemPrintModule as jest.Mock).mockReset();
  });

  it('printPdf() defaults jobName to "Document" and resolves to undefined', async () => {
    const fakeModule = createFakeModule();
    (getSystemPrintModule as jest.Mock).mockReturnValue(fakeModule);

    await expect(SystemPrinter.printPdf('file:///doc.pdf')).resolves.toBeUndefined();
    expect(fakeModule.printPdf).toHaveBeenCalledWith('file:///doc.pdf', 'Document');
  });

  it('printPdf() forwards a given jobName instead of the default', async () => {
    const fakeModule = createFakeModule();
    (getSystemPrintModule as jest.Mock).mockReturnValue(fakeModule);

    await SystemPrinter.printPdf('file:///doc.pdf', { jobName: 'Invoice #42' });
    expect(fakeModule.printPdf).toHaveBeenCalledWith('file:///doc.pdf', 'Invoice #42');
  });

  it('printImage() defaults jobName to "Image"', async () => {
    const fakeModule = createFakeModule();
    (getSystemPrintModule as jest.Mock).mockReturnValue(fakeModule);

    await SystemPrinter.printImage('file:///photo.jpg');
    expect(fakeModule.printImage).toHaveBeenCalledWith('file:///photo.jpg', 'Image');
  });

  it('an explicit empty or whitespace-only jobName falls back to the default instead of reaching native', async () => {
    const fakeModule = createFakeModule();
    (getSystemPrintModule as jest.Mock).mockReturnValue(fakeModule);

    await SystemPrinter.printPdf('file:///doc.pdf', { jobName: '' });
    expect(fakeModule.printPdf).toHaveBeenCalledWith('file:///doc.pdf', 'Document');

    await SystemPrinter.printImage('file:///photo.jpg', { jobName: '   ' });
    expect(fakeModule.printImage).toHaveBeenCalledWith('file:///photo.jpg', 'Image');
  });

  it('printHtml() defaults jobName to "Document" and forwards html unchanged', async () => {
    const fakeModule = createFakeModule();
    (getSystemPrintModule as jest.Mock).mockReturnValue(fakeModule);

    await SystemPrinter.printHtml('<h1>Hello</h1>');
    expect(fakeModule.printHtml).toHaveBeenCalledWith('<h1>Hello</h1>', 'Document');
  });

  it('propagates a native rejection through mapNativeError', async () => {
    const fakeModule = createFakeModule();
    (fakeModule.printPdf as jest.Mock).mockRejectedValue(new Error('SYSPRINT_UNREADABLE_CONTENT: bad file'));
    (getSystemPrintModule as jest.Mock).mockReturnValue(fakeModule);

    await expect(SystemPrinter.printPdf('file:///bad.pdf')).rejects.toBeInstanceOf(SystemPrintResourceError);
  });
});
