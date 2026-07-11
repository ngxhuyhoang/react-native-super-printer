import { ConnectionError, PrinterError, TimeoutError, WriteError } from '@super-printer/core';
import { TcpNativeError } from '../errors';

/**
 * Native (Kotlin/Swift) exceptions cross the JSI boundary as a plain `Error` with only `.message`
 * preserved. Every native call in this package normalizes its failures into a `"TCP_<CODE>:
 * message"` prefix before throwing/rejecting (see `android/.../TcpErrors.kt` and
 * `ios/TcpErrors.swift`); this function is the single place that turns that convention back into
 * the right `@super-printer/core` / `@super-printer/tcp` error class.
 *
 * Unlike `@super-printer/sunmi` (a device/job-shaped SDK that needed its own error classes for
 * capability/job-result failures), TCP is exactly the "connection + byte-stream" shape `core`'s
 * `ConnectionError`/`WriteError`/`TimeoutError` were designed for — `core`'s hierarchy is the
 * primary classification here, `TcpNativeError` is only the last-resort fallback.
 *
 * `context` only affects the fallback used when the message doesn't match a known `TCP_*` prefix:
 * `'connect'` falls back to `ConnectionError`, `'write'` falls back to `WriteError`, everything
 * else falls back to `TcpNativeError`.
 */
export function mapNativeError(cause: unknown, context: 'connect' | 'write' | 'operation' = 'operation'): never {
  if (cause instanceof PrinterError) {
    throw cause;
  }
  const message = cause instanceof Error ? cause.message : String(cause);

  if (
    message.startsWith('TCP_CONNECTION_REFUSED') ||
    message.startsWith('TCP_HOST_UNREACHABLE') ||
    message.startsWith('TCP_NOT_CONNECTED')
  ) {
    throw new ConnectionError(message, cause);
  }
  if (message.startsWith('TCP_TIMEOUT')) {
    throw new TimeoutError(message);
  }
  if (message.startsWith('TCP_WRITE_FAILED')) {
    throw new WriteError(message, cause);
  }

  if (context === 'connect') {
    throw new ConnectionError(message, cause);
  }
  if (context === 'write') {
    throw new WriteError(message, cause);
  }
  throw new TcpNativeError(message, cause);
}
