import NitroModules
import UIKit

/// The single autolinked entry point (`nitro.json`'s only `autolinking` entry). All input
/// validation (file exists, `UIPrintInteractionController.canPrint(data)` for PDF, successful
/// `UIImage` decode) happens before ever touching UIKit, since a malformed printing item risks
/// an uncatchable Objective-C `NSException`, not a catchable Swift error — pre-validation
/// mitigates this, it doesn't eliminate the residual risk.
final class SystemPrintModuleImpl: HybridSystemPrintModuleSpec {
  func printPdf(uri: String, jobName: String) throws -> Promise<Void> {
    let url = try SystemPrintSource.resolveFileURL(uri)
    let data = try SystemPrintSource.readData(at: url)
    guard UIPrintInteractionController.canPrint(data) else {
      throw SystemPrintErrors.unreadableContent(url.lastPathComponent)
    }
    return Promise.async {
      try await Self.presentPdf(data: data, jobName: jobName)
    }
  }

  func printImage(uri: String, jobName: String) throws -> Promise<Void> {
    let url = try SystemPrintSource.resolveFileURL(uri)
    let image = try SystemPrintSource.loadImage(at: url)
    return Promise.async {
      try await Self.presentImage(image: image, jobName: jobName)
    }
  }

  func printHtml(html: String, jobName: String) throws -> Promise<Void> {
    // Reject whitespace-only content too, not just the exact empty string — matches Android's
    // `html.isBlank()` guard in `SystemPrintModuleImpl.kt`, which otherwise presents a blank
    // AirPrint sheet on iOS for input Android would reject up front.
    guard !html.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty else {
      throw SystemPrintErrors.invalidArgument("empty html")
    }
    return Promise.async {
      try await Self.presentHtml(html: html, jobName: jobName)
    }
  }

  @MainActor
  private static func presentPdf(data: Data, jobName: String) throws {
    let controller = UIPrintInteractionController.shared
    let info = UIPrintInfo(dictionary: nil)
    info.outputType = .general
    info.jobName = jobName
    controller.printInfo = info
    controller.printingItem = data
    try SystemPrintPresentation.present(controller)
  }

  @MainActor
  private static func presentImage(image: UIImage, jobName: String) throws {
    let controller = UIPrintInteractionController.shared
    let info = UIPrintInfo(dictionary: nil)
    info.outputType = .photo
    info.jobName = jobName
    controller.printInfo = info
    controller.printingItem = image
    try SystemPrintPresentation.present(controller)
  }

  @MainActor
  private static func presentHtml(html: String, jobName: String) throws {
    let controller = UIPrintInteractionController.shared
    let info = UIPrintInfo(dictionary: nil)
    info.outputType = .general
    info.jobName = jobName
    controller.printInfo = info
    controller.printFormatter = UIMarkupTextPrintFormatter(markupText: html)
    try SystemPrintPresentation.present(controller)
  }
}
