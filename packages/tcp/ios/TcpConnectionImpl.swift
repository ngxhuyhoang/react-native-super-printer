import Network
import NitroModules

/// The single autolinked entry point (`nitro.json`'s only `autolinking` entry) — one socket per
/// instance, never a cached singleton (see `Tcp.nitro.ts`).
///
/// Critical, non-obvious correctness point: `NWConnection` reports connection-refused/
/// host-unreachable as `.waiting(NWError)`, NOT `.failed` — and sits there auto-retrying forever
/// by default. This implementation treats `.waiting` as a hard failure ONLY while still inside
/// the connect phase (guarded by `settled`) and maps the underlying `NWError.posix` code to the
/// matching `TCP_*` error — without this, every refused/unreachable connection would silently
/// fall through to the connect-timeout path and misreport as a timeout, breaking parity with the
/// Android side (which correctly throws a connection error for `ConnectException`).
final class TcpConnectionImpl: HybridTcpConnectionSpec {
  private let queue = DispatchQueue(label: "com.margelo.nitro.tcp.connection")
  private var connection: NWConnection?
  private var isDisconnecting = false

  // `isConnected()` must not use `queue.sync` against this connection's own serial queue — if
  // it's ever called reentrantly from a callback already executing on that queue (e.g. a JS
  // onData/onDisconnect handler synchronously calling `isConnected()`), `queue.sync` deadlocks.
  private let readyLock = NSLock()
  private var readyFlag = false
  private var isReady: Bool {
    get {
      readyLock.lock()
      defer { readyLock.unlock() }
      return readyFlag
    }
    set {
      readyLock.lock()
      readyFlag = newValue
      readyLock.unlock()
    }
  }

  private var onDataListener: ((ArrayBuffer) -> Void)?
  private var onDisconnectListener: ((String) -> Void)?

  func connect(host: String, port: Double, connectTimeoutMs: Double) throws -> Promise<Void> {
    Promise.async {
      try await withCheckedThrowingContinuation { (continuation: CheckedContinuation<Void, Error>) in
        self.queue.async {
          guard self.connection == nil else {
            continuation.resume() // defensive no-op; JS layer already guards this
            return
          }
          guard let nwPort = NWEndpoint.Port(rawValue: UInt16(exactly: port) ?? 0) else {
            continuation.resume(throwing: TcpErrors.native("invalid port \(port)"))
            return
          }
          let conn = NWConnection(host: NWEndpoint.Host(host), port: nwPort, using: .tcp)
          self.connection = conn
          self.isDisconnecting = false
          var settled = false

          let timeoutItem = DispatchWorkItem { [weak self] in
            guard let self, !settled else { return }
            settled = true
            self.isDisconnecting = true
            self.connection = nil
            conn.cancel()
            continuation.resume(throwing: TcpErrors.timeout(host, Int(port), Int(connectTimeoutMs)))
          }
          self.queue.asyncAfter(deadline: .now() + .milliseconds(Int(connectTimeoutMs)), execute: timeoutItem)

          conn.stateUpdateHandler = { [weak self] state in
            guard let self else { return }
            switch state {
            case .ready:
              guard !settled else { return }
              settled = true
              timeoutItem.cancel()
              self.isReady = true
              self.startReceiveLoop(on: conn)
              continuation.resume()

            case .waiting(let error):
              guard !settled else { return }
              settled = true
              timeoutItem.cancel()
              self.isDisconnecting = true
              self.connection = nil
              conn.cancel()
              continuation.resume(throwing: self.mapConnectError(error, host: host, port: Int(port)))

            case .failed(let error):
              self.isReady = false
              self.connection = nil
              if !settled {
                settled = true
                timeoutItem.cancel()
                continuation.resume(throwing: self.mapConnectError(error, host: host, port: Int(port)))
              } else if !self.isDisconnecting {
                self.notifyDisconnect(reason: "TCP_NATIVE: \(error.debugDescription)")
              }

            case .cancelled:
              self.isReady = false
              self.connection = nil
              // Only reached via our own conn.cancel() — isDisconnecting is always true here.

            default:
              break // .setup, .preparing
            }
          }
          conn.start(queue: self.queue)
        }
      }
    }
  }

  private func mapConnectError(_ error: NWError, host: String, port: Int) -> Error {
    if case .posix(let code) = error {
      switch code {
      case .ECONNREFUSED:
        return TcpErrors.connectionRefused(host, port)
      case .EHOSTUNREACH, .ENETUNREACH:
        return TcpErrors.hostUnreachable(host, port)
      default:
        break
      }
    }
    return TcpErrors.native(error.debugDescription)
  }

  private func startReceiveLoop(on conn: NWConnection) {
    conn.receive(minimumIncompleteLength: 1, maximumLength: 65536) { [weak self] data, _, isComplete, error in
      guard let self, self.connection === conn else { return } // stale callback from a superseded connection
      if let data, !data.isEmpty, let listener = self.onDataListener, let buffer = try? ArrayBuffer.copy(data: data) {
        listener(buffer)
      }
      if let error {
        self.isReady = false
        // Must clear `connection`/cancel here, same as the `.failed` stateUpdateHandler case below
        // — otherwise the next connect() sees a stale non-nil `connection` and silently no-ops
        // forever (see the `isComplete` branch's comment for the full explanation).
        let shouldNotify = !self.isDisconnecting
        self.isDisconnecting = true
        self.connection = nil
        conn.cancel()
        if shouldNotify {
          self.notifyDisconnect(reason: "TCP_NATIVE: \(error.debugDescription)")
        }
        return
      }
      if isComplete {
        self.isReady = false
        // The remote host closing its end (common for printers that close the socket after each
        // job) must clear `connection`/cancel it, exactly like the `.failed` case — otherwise the
        // next connect() call's `guard self.connection == nil` sees this stale connection and
        // silently no-ops, permanently wedging the instance. Capture whether to notify BEFORE
        // setting `isDisconnecting`, so this unsolicited close is still reported (unlike a caller-
        // requested disconnect()) even though `isDisconnecting` must become true before `cancel()`
        // to keep the `.cancelled` case's "only reached via our own cancel()" invariant true.
        let shouldNotify = !self.isDisconnecting
        self.isDisconnecting = true
        self.connection = nil
        conn.cancel()
        if shouldNotify {
          self.notifyDisconnect(reason: "TCP_NOT_CONNECTED: connection closed by remote host")
        }
        return
      }
      self.startReceiveLoop(on: conn)
    }
  }

  func disconnect() throws -> Promise<Void> {
    Promise.async {
      await withCheckedContinuation { (continuation: CheckedContinuation<Void, Never>) in
        self.queue.async {
          if let conn = self.connection {
            self.isDisconnecting = true
            self.connection = nil // set BEFORE cancel() so any in-flight callback's identity check already fails
            self.isReady = false
            conn.cancel()
          }
          continuation.resume()
        }
      }
    }
  }

  func isConnected() throws -> Bool {
    isReady
  }

  func write(data: ArrayBuffer) throws -> Promise<Void> {
    Promise.async {
      try await withCheckedThrowingContinuation { (continuation: CheckedContinuation<Void, Error>) in
        self.queue.async {
          guard let conn = self.connection, self.isReady else {
            continuation.resume(throwing: TcpErrors.notConnected())
            return
          }
          // Copy defensively: don't assume the ArrayBuffer's backing Data outlives this call.
          let payload = data.toData(copyIfNeeded: true)
          conn.send(
            content: payload,
            completion: .contentProcessed { error in
              if let error {
                continuation.resume(throwing: TcpErrors.writeFailed(error.debugDescription))
              } else {
                continuation.resume()
              }
            }
          )
        }
      }
    }
  }

  func setOnDataListener(onData: @escaping (_ data: ArrayBuffer) -> Void) throws {
    onDataListener = onData
  }

  func setOnDisconnectListener(onDisconnect: @escaping (_ reason: String) -> Void) throws {
    onDisconnectListener = onDisconnect
  }

  private func notifyDisconnect(reason: String) {
    onDisconnectListener?(reason)
  }
}
