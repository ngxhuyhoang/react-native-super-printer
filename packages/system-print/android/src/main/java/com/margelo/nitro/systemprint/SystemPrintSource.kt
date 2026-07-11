package com.margelo.nitro.systemprint

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.net.Uri
import java.io.File
import java.io.FileNotFoundException
import java.io.IOException
import java.io.InputStream

/**
 * Resolves a `file://` path, bare absolute path, or Android `content://` URI into an openable
 * resource, normalizing the failure modes system-print's native side needs to distinguish
 * (unopenable URI vs. missing file vs. undecodable content). Shared by `printPdf`'s streaming
 * adapter and `printImage`'s bitmap decode. Deliberately does not handle `http(s)://` — v1 scope
 * is local resources only (see `SystemPrintModule.nitro.ts`).
 */
internal object SystemPrintSource {
  fun resolveUri(raw: String): Uri {
    val uri = if (raw.contains("://")) Uri.parse(raw) else Uri.fromFile(File(raw))
    if (uri.scheme != "file" && uri.scheme != "content") {
      throw SystemPrintErrors.invalidUri(raw)
    }
    return uri
  }

  fun displayName(uri: Uri): String {
    return uri.lastPathSegment?.substringAfterLast('/')?.takeIf { it.isNotBlank() } ?: "Document"
  }

  fun openInputStream(context: Context, uri: Uri): InputStream {
    return try {
      context.contentResolver.openInputStream(uri) ?: throw SystemPrintErrors.fileNotFound(uri.toString())
    } catch (e: FileNotFoundException) {
      throw SystemPrintErrors.fileNotFound(uri.toString(), e)
    }
  }

  /** Validates the PDF is at least openable up front — full parse validity is left to `PrintManager`. */
  fun validatePdfReadable(context: Context, uri: Uri) {
    try {
      openInputStream(context, uri).use { /* just confirms it opens */ }
    } catch (e: IOException) {
      throw SystemPrintErrors.unreadableContent(uri.toString(), e)
    }
  }

  fun decodeBitmap(context: Context, raw: String): Bitmap {
    val uri = resolveUri(raw)
    return try {
      openInputStream(context, uri).use { input ->
        BitmapFactory.decodeStream(input) ?: throw SystemPrintErrors.unreadableContent(raw)
      }
    } catch (e: IOException) {
      throw SystemPrintErrors.unreadableContent(raw, e)
    }
  }
}
