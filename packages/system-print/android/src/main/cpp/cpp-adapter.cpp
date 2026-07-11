#include <jni.h>
#include <fbjni/fbjni.h>
#include "SuperPrinterSystemPrintOnLoad.hpp"

JNIEXPORT jint JNICALL JNI_OnLoad(JavaVM* vm, void*) {
  return facebook::jni::initialize(vm, []() {
    margelo::nitro::systemprint::registerAllNatives();
  });
}
