import NitroModules

/// Builds a `"TCP_<CODE>: message"`-prefixed `RuntimeError` before it crosses the JSI boundary —
/// Nitro only round-trips a thrown value's description string, never a custom exception
/// subclass, so this prefix is the only channel available for the TS side's `mapNativeError` to
/// classify the failure without guessing from free-text. Same convention as the Android side's
/// `TcpErrors.kt`.
enum TcpErrors {
  static func connectionRefused(_ host: String, _ port: Int) -> RuntimeError {
    RuntimeError("TCP_CONNECTION_REFUSED: connection to \(host):\(port) was refused")
  }

  static func hostUnreachable(_ host: String, _ port: Int) -> RuntimeError {
    RuntimeError("TCP_HOST_UNREACHABLE: \(host):\(port) is unreachable")
  }

  static func timeout(_ host: String, _ port: Int, _ timeoutMs: Int) -> RuntimeError {
    RuntimeError("TCP_TIMEOUT: connect to \(host):\(port) did not complete within \(timeoutMs)ms")
  }

  static func notConnected() -> RuntimeError {
    RuntimeError("TCP_NOT_CONNECTED: socket is not connected")
  }

  static func writeFailed(_ detail: String) -> RuntimeError {
    RuntimeError("TCP_WRITE_FAILED: \(detail)")
  }

  static func native(_ message: String) -> RuntimeError {
    RuntimeError("TCP_NATIVE: \(message)")
  }
}
