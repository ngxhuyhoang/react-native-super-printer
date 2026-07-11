package com.margelo.nitro.systemprint

import android.app.Activity
import android.content.Context
import android.print.PrintAttributes
import android.print.PrintManager
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.print.PrintHelper
import com.margelo.nitro.NitroModules
import com.margelo.nitro.core.Promise
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.suspendCancellableCoroutine
import kotlinx.coroutines.withContext
import kotlin.coroutines.resume
import kotlin.coroutines.resumeWithException

/**
 * The single autolinked entry point (`nitro.json`'s only `autolinking` entry). `Promise.async`'s
 * default coroutine scope is `Dispatchers.Default`, NOT main-thread — every method here
 * explicitly hops to `Dispatchers.Main` before touching `PrintManager`/`PrintHelper`/`WebView`,
 * since all three are UI-thread APIs.
 *
 * v1 scope (see `SystemPrintModule.nitro.ts`): every method resolves once the native print UI
 * has been PRESENTED, not once the underlying job completes. `PrintManager.print()` gives no
 * completion *or* presentation signal at all — "didn't throw while calling it" is the only
 * proxy available, stated here rather than left implicit.
 */
class SystemPrintModuleImpl : HybridSystemPrintModuleSpec() {

  private var activeHtmlWebView: WebView? = null

  override fun printPdf(uri: String, jobName: String): Promise<Unit> = Promise.async {
    val activity = requireActivity()
    val resolved = SystemPrintSource.resolveUri(uri)
    withContext(Dispatchers.IO) {
      SystemPrintSource.validatePdfReadable(activity, resolved)
    }
    withContext(Dispatchers.Main) {
      val printManager = requireSystemPrintManager(activity)
      val displayName = jobName.ifBlank { SystemPrintSource.displayName(resolved) }
      val adapter = PdfPrintDocumentAdapter(activity, resolved, displayName)
      try {
        printManager.print(displayName, adapter, PrintAttributes.Builder().build())
      } catch (e: Exception) {
        throw SystemPrintErrors.presentFailed(e)
      }
    }
  }

  override fun printImage(uri: String, jobName: String): Promise<Unit> = Promise.async {
    val activity = requireActivity()
    val bitmap = withContext(Dispatchers.IO) { SystemPrintSource.decodeBitmap(activity, uri) }
    withContext(Dispatchers.Main) {
      try {
        val helper = PrintHelper(activity).apply { scaleMode = PrintHelper.SCALE_MODE_FIT }
        helper.printBitmap(jobName, bitmap)
      } catch (e: Exception) {
        throw SystemPrintErrors.presentFailed(e)
      }
    }
  }

  override fun printHtml(html: String, jobName: String): Promise<Unit> = Promise.async {
    if (html.isBlank()) {
      throw SystemPrintErrors.native("empty html")
    }
    val activity = requireActivity()
    val printManager = requireSystemPrintManager(activity)
    withContext(Dispatchers.Main) {
      suspendCancellableCoroutine { continuation ->
        // Bounds the leak to at most one retained WebView between calls: the previous call's
        // WebView can't safely be destroyed as soon as ITS print job is submitted (the
        // PrintDocumentAdapter created from it still needs the live view while the OS streams
        // the print output later), but by the time a NEW printHtml() call starts, the previous
        // call has certainly already resolved or failed, so it's safe to release here.
        activeHtmlWebView?.destroy()
        val webView = WebView(activity)
        activeHtmlWebView = webView
        webView.webViewClient = object : WebViewClient() {
          override fun onPageFinished(view: WebView, url: String) {
            if (!continuation.isActive) return
            try {
              val adapter = view.createPrintDocumentAdapter(jobName)
              printManager.print(jobName, adapter, PrintAttributes.Builder().build())
              continuation.resume(Unit)
            } catch (e: Exception) {
              continuation.resumeWithException(SystemPrintErrors.presentFailed(e))
            }
          }

          override fun onReceivedError(view: WebView, request: WebResourceRequest, error: WebResourceError) {
            if (continuation.isActive && request.isForMainFrame) {
              continuation.resumeWithException(SystemPrintErrors.htmlRenderFailed(error.description?.toString()))
            }
          }
        }
        webView.loadDataWithBaseURL(null, html, "text/html", "UTF-8", null)
      }
    }
  }

  private fun requireActivity(): Activity {
    return NitroModules.applicationContext?.currentActivity ?: throw SystemPrintErrors.noActivity()
  }

  private fun requireSystemPrintManager(context: Context): PrintManager {
    return context.getSystemService(Context.PRINT_SERVICE) as? PrintManager
      ?: throw SystemPrintErrors.native("PrintManager unavailable")
  }
}
