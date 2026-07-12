import { resolveImageBytes } from '../internal/resolve-image-bytes';

describe('resolveImageBytes', () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('fetches the given URI and returns its bytes as an ArrayBuffer', async () => {
    const bytes = new Uint8Array([1, 2, 3]).buffer;
    const fetchMock = jest.fn().mockResolvedValue({ arrayBuffer: () => Promise.resolve(bytes) });
    global.fetch = fetchMock as unknown as typeof fetch;

    const result = await resolveImageBytes('file:///tmp/photo.jpg');

    expect(fetchMock).toHaveBeenCalledWith('file:///tmp/photo.jpg');
    expect(result).toBe(bytes);
  });

  it('propagates a fetch rejection as-is, unwrapped', async () => {
    const error = new Error('ENOENT: no such file');
    global.fetch = jest.fn().mockRejectedValue(error) as unknown as typeof fetch;

    await expect(resolveImageBytes('file:///missing.jpg')).rejects.toBe(error);
  });

  it('works the same for content:// and http(s):// URIs', async () => {
    const bytes = new Uint8Array([9]).buffer;
    const fetchMock = jest.fn().mockResolvedValue({ arrayBuffer: () => Promise.resolve(bytes) });
    global.fetch = fetchMock as unknown as typeof fetch;

    await resolveImageBytes('content://media/external/images/media/1');
    await resolveImageBytes('https://example.com/logo.png');

    expect(fetchMock).toHaveBeenNthCalledWith(1, 'content://media/external/images/media/1');
    expect(fetchMock).toHaveBeenNthCalledWith(2, 'https://example.com/logo.png');
  });
});
