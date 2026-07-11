package com.margelo.nitro.sunmi

import com.margelo.nitro.core.Promise
import com.sunmi.printerx.api.FileApi

/** For specific external file-capable printer models only (PANTUM P3017D/CP1100/BP5126DN,
 *  HPRT U100, per Sunmi's docs). */
class SunmiFileApiImpl(private val native: FileApi) : HybridSunmiFileApiSpec() {
  override fun printFile(path: String, style: SunmiFileStyle?): Promise<Unit> = submitPrintJob { result ->
    native.printFile(path, style.toNative(), result)
  }
}
