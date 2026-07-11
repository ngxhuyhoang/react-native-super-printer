package com.margelo.nitro.systemprint

import android.content.Context
import android.net.Uri
import android.os.Bundle
import android.os.CancellationSignal
import android.os.ParcelFileDescriptor
import android.print.PageRange
import android.print.PrintAttributes
import android.print.PrintDocumentAdapter
import android.print.PrintDocumentInfo
import java.io.FileOutputStream

/**
 * Minimal adapter that streams an already-on-disk/content-provider PDF's bytes verbatim to
 * `PrintManager` — v1 scope has no job-status tracking (see `SystemPrintModule.nitro.ts`), so
 * `onLayout`/`onWrite` are invoked later by the OS (potentially after `printPdf()`'s Promise has
 * already resolved, or never, if the user cancels) with no bridge back to JS.
 */
internal class PdfPrintDocumentAdapter(
  private val context: Context,
  private val uri: Uri,
  private val jobName: String,
) : PrintDocumentAdapter() {

  override fun onLayout(
    oldAttributes: PrintAttributes?,
    newAttributes: PrintAttributes,
    cancellationSignal: CancellationSignal?,
    callback: LayoutResultCallback,
    extras: Bundle?,
  ) {
    if (cancellationSignal?.isCanceled == true) {
      callback.onLayoutCancelled()
      return
    }
    val info = PrintDocumentInfo.Builder(jobName)
      .setContentType(PrintDocumentInfo.CONTENT_TYPE_DOCUMENT)
      .setPageCount(PrintDocumentInfo.PAGE_COUNT_UNKNOWN)
      .build()
    callback.onLayoutFinished(info, oldAttributes != newAttributes)
  }

  override fun onWrite(
    pages: Array<out PageRange>?,
    destination: ParcelFileDescriptor,
    cancellationSignal: CancellationSignal?,
    callback: WriteResultCallback,
  ) {
    try {
      SystemPrintSource.openInputStream(context, uri).use { input ->
        FileOutputStream(destination.fileDescriptor).use { output ->
          input.copyTo(output)
        }
      }
      callback.onWriteFinished(arrayOf(PageRange.ALL_PAGES))
    } catch (e: Exception) {
      // `SystemPrintSource.openInputStream` throws `IllegalStateException` (not `IOException`) on
      // an unreadable content:// URI (permission revoked, file deleted, provider process died —
      // realistic between printPdf()'s upfront check and this later OS callback) — catch broadly
      // so this terminal print-framework callback boundary never lets an exception escape
      // uncaught, instead of only handling the narrower IOException case.
      callback.onWriteFailed(e.message)
    }
  }
}
