import type { TcpConnection } from '../Tcp.nitro';

/**
 * Shared fallback — resolved by plain `tsc`/`ts-jest` module resolution (which has no concept of
 * Metro's `.ios.ts`/`.android.ts` platform-extension resolution). In a real bundled app, Metro
 * always prefers the platform-specific sibling file, so this should never actually run there; it
 * exists so this package's own typecheck/test scripts have something to resolve
 * `./native/createTcpConnection` to. Unlike `@super-printer/sunmi`'s iOS stub, there is no
 * legitimate "this platform is unsupported" case for `tcp` — both `.ios.ts` and `.android.ts` are
 * real implementations — so this throws a plain `Error`, not `PlatformNotSupportedError`.
 */
export function createTcpConnection(): TcpConnection {
  throw new Error('@super-printer/tcp: no platform implementation was resolved for createTcpConnection().');
}
