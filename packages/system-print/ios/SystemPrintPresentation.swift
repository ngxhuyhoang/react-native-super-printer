import UIKit

/// No "current view controller" helper exists in `react-native-nitro-modules`'s Swift API, and
/// there's no local precedent in this repo to copy — this reimplements the same scene-walk
/// React Native's own `RCTKeyWindow()`/`RCTPresentedViewController()` do internally
/// (`node_modules/react-native/React/Base/RCTUtils.mm`), in plain Swift rather than bridging
/// into that ObjC++ helper, since nitrogen's generated podspec configures
/// `SWIFT_INSTALL_OBJC_HEADER = NO` / `objcxx` interop and this repo has never exercised that
/// bridge.
///
/// v1 scope (see `SystemPrintModule.nitro.ts`): resolves once the print UI is PRESENTED, not
/// once the job completes. `UIPrintInteractionController.present(animated:completionHandler:)`
/// on iPhone returns `Void` with no synchronous signal at all — "didn't throw while calling
/// `present()`" is the only proxy available there, same honesty level as the Android side. iPad
/// uses the popover overload, which gives one genuine synchronous success/failure `Bool` — the
/// only hard presentation signal in this entire design.
@MainActor
enum SystemPrintPresentation {
  static func present(_ controller: UIPrintInteractionController) throws {
    guard let anchorView = activeAnchorView() else {
      throw SystemPrintErrors.noViewController()
    }

    if UIDevice.current.userInterfaceIdiom == .pad {
      let rect = CGRect(x: anchorView.bounds.midX, y: anchorView.bounds.midY, width: 0, height: 0)
      let presented = controller.present(from: rect, in: anchorView, animated: true) { _, _, _ in
        // Completion intentionally discarded — v1 resolves on presentation, not completion.
      }
      guard presented else {
        throw SystemPrintErrors.presentFailed("popover could not be presented")
      }
    } else {
      controller.present(animated: true) { _, _, _ in
        // Completion intentionally discarded, same reasoning.
      }
    }
  }

  private static func activeAnchorView() -> UIView? {
    let scenes = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }
    let scene = scenes.first { $0.activationState == .foregroundActive } ?? scenes.first
    let window = scene?.windows.first { $0.isKeyWindow } ?? scene?.windows.first
    return window?.rootViewController?.view
  }
}
