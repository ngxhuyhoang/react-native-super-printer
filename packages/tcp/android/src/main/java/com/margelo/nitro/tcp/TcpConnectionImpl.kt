package com.margelo.nitro.tcp

import com.margelo.nitro.core.ArrayBuffer
import com.margelo.nitro.core.Promise
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.io.IOException
import java.net.ConnectException
import java.net.InetSocketAddress
import java.net.NoRouteToHostException
import java.net.Socket
import java.net.SocketTimeoutException
import java.net.UnknownHostException

/**
 * The single autolinked entry point (`nitro.json`'s only `autolinking` entry) — one socket per
 * instance, never a cached singleton (see `Tcp.nitro.ts`). `Promise.async`'s default coroutine
 * scope is NOT main-thread, but every blocking call here still runs under an explicit
 * `Dispatchers.IO` hop for clarity and to guarantee off-main-thread execution regardless of
 * caller context.
 *
 * Race-safety: `disconnect()` nulls the `socket` field BEFORE calling `.close()`, and the read
 * loop compares the closed-over `boundSocket` against the current field BY IDENTITY (`socket ===
 * boundSocket`) before treating a read failure as unsolicited — a shared boolean flag alone races
 * if `disconnect()` -> `connect()` happen back-to-back fast enough that the old read loop's
 * pending `IOException` observes the flag after it's already been reset by the new `connect()`.
 */
class TcpConnectionImpl : HybridTcpConnectionSpec() {

  private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
  @Volatile private var socket: Socket? = null
  @Volatile private var isDisconnecting = false
  private var readJob: Job? = null
  private var onDataListener: ((ArrayBuffer) -> Unit)? = null
  private var onDisconnectListener: ((String) -> Unit)? = null

  override fun connect(host: String, port: Double, connectTimeoutMs: Double): Promise<Unit> = Promise.async {
    if (socket != null) return@async // defensive no-op; JS layer already guards this
    val portInt = port.toInt()
    val timeoutInt = connectTimeoutMs.toInt()

    val newSocket = withContext(Dispatchers.IO) {
      val s = Socket()
      try {
        s.connect(InetSocketAddress(host, portInt), timeoutInt)
      } catch (e: SocketTimeoutException) {
        throw TcpErrors.timeout(host, portInt, timeoutInt)
      } catch (e: ConnectException) {
        throw TcpErrors.connectionRefused(host, portInt, e)
      } catch (e: NoRouteToHostException) {
        throw TcpErrors.hostUnreachable(host, portInt, e)
      } catch (e: UnknownHostException) {
        throw TcpErrors.hostUnreachable(host, portInt, e)
      } catch (e: IOException) {
        throw TcpErrors.native(e.message ?: "connect failed", e)
      }
      s
    }

    socket = newSocket
    isDisconnecting = false
    startReadLoop(newSocket)
  }

  private fun startReadLoop(boundSocket: Socket) {
    readJob = scope.launch {
      val input = boundSocket.getInputStream()
      val buffer = ByteArray(4096)
      try {
        while (isActive) {
          val n = input.read(buffer)
          if (n == -1) {
            if (socket === boundSocket && !isDisconnecting) {
              notifyDisconnect("TCP_NOT_CONNECTED: connection closed by remote host", boundSocket)
            }
            break
          }
          onDataListener?.invoke(ArrayBuffer.copy(buffer.copyOf(n)))
        }
      } catch (e: IOException) {
        // Only unsolicited if this is still the live socket AND we didn't cause the close
        // ourselves — see disconnect()'s field-nulling order for why this check is race-free.
        if (socket === boundSocket && !isDisconnecting) {
          notifyDisconnect("TCP_NATIVE: ${e.message ?: "read failed"}", boundSocket)
        }
      }
    }
  }

  override fun disconnect(): Promise<Unit> = Promise.async {
    withContext(Dispatchers.IO) {
      val current = socket ?: return@withContext
      isDisconnecting = true
      // Set BEFORE close(), so the read loop's identity check already fails by the time close()
      // unblocks its pending read() on another thread.
      socket = null
      readJob?.cancel()
      try {
        current.close()
      } catch (e: IOException) {
        // ignore — closing an already-broken socket
      }
      readJob?.join()
      readJob = null
    }
  }

  override fun isConnected(): Boolean {
    val s = socket
    return s != null && s.isConnected && !s.isClosed
  }

  override fun write(data: ArrayBuffer): Promise<Unit> = Promise.async {
    val current = socket ?: throw TcpErrors.notConnected()
    withContext(Dispatchers.IO) {
      try {
        val out = current.getOutputStream()
        out.write(data.toByteArray())
        out.flush()
      } catch (e: IOException) {
        throw TcpErrors.writeFailed(e)
      }
    }
  }

  override fun setOnDataListener(onData: (data: ArrayBuffer) -> Unit) {
    onDataListener = onData
  }

  override fun setOnDisconnectListener(onDisconnect: (reason: String) -> Unit) {
    onDisconnectListener = onDisconnect
  }

  private fun notifyDisconnect(reason: String, closingSocket: Socket) {
    socket = null
    // An unsolicited disconnect (remote EOF or a read error) never runs disconnect()'s own
    // close() — without this, the local Socket/fd is abandoned to GC finalization instead of
    // being released promptly, leaking one fd per connect/disconnect cycle.
    try {
      closingSocket.close()
    } catch (e: IOException) {
      // ignore — closing an already-broken socket
    }
    onDisconnectListener?.invoke(reason)
  }
}
