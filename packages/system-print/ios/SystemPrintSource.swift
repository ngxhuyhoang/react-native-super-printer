import UIKit

/// Resolves a `file://` URL or bare absolute path into an openable resource, normalizing the
/// failure modes system-print's native side needs to distinguish (unopenable URI vs. missing
/// file vs. undecodable content). Deliberately does not handle `http(s)://` — v1 scope is local
/// resources only (see `SystemPrintModule.nitro.ts`). Mirrors the Android side's
/// `SystemPrintSource.kt`.
enum SystemPrintSource {
  static func resolveFileURL(_ raw: String) throws -> URL {
    if raw.contains("://") {
      guard let url = URL(string: raw), url.isFileURL else {
        throw SystemPrintErrors.invalidUri(raw)
      }
      return url
    }
    return URL(fileURLWithPath: raw)
  }

  static func readData(at url: URL) throws -> Data {
    guard FileManager.default.fileExists(atPath: url.path) else {
      throw SystemPrintErrors.fileNotFound(url.path)
    }
    do {
      return try Data(contentsOf: url)
    } catch {
      throw SystemPrintErrors.unreadableContent(url.lastPathComponent)
    }
  }

  static func loadImage(at url: URL) throws -> UIImage {
    guard FileManager.default.fileExists(atPath: url.path) else {
      throw SystemPrintErrors.fileNotFound(url.path)
    }
    guard let image = UIImage(contentsOfFile: url.path) else {
      throw SystemPrintErrors.unreadableContent(url.lastPathComponent)
    }
    return image
  }
}
