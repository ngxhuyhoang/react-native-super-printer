/**
 * Loads a `file://`, `content://`, or `http(s)://` image URI into the `ArrayBuffer` of
 * PNG/JPEG-encoded bytes the native side expects. Goes through React Native's own `fetch`,
 * which already knows how to read all three URI schemes — no native code is needed to support
 * "just pass a file". If `fetch` rejects (bad path, missing permission, ...), that error
 * propagates as-is; it isn't wrapped in one of this package's `PrinterError` subclasses, since
 * it's a caller-input/IO problem, not a printer operation failure.
 */
export async function resolveImageBytes(uri: string): Promise<ArrayBuffer> {
  const response = await fetch(uri);
  return response.arrayBuffer();
}
