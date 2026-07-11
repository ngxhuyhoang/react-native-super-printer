package com.margelo.nitro.systemprint

import com.facebook.react.BaseReactPackage
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.module.model.ReactModuleInfoProvider

/**
 * Exposes no classic Native Modules (this package is 100% HybridObjects) — this class exists
 * solely so RN autolinking calls `SuperPrinterSystemPrintOnLoad.initializeNative()` on app
 * startup, which loads the generated JNI library and registers the HybridObject constructor.
 */
class SuperPrinterSystemPrintPackage : BaseReactPackage() {
  override fun getModule(name: String, reactContext: ReactApplicationContext): NativeModule? = null

  override fun getReactModuleInfoProvider(): ReactModuleInfoProvider = ReactModuleInfoProvider { HashMap() }

  companion object {
    init {
      SuperPrinterSystemPrintOnLoad.initializeNative()
    }
  }
}
