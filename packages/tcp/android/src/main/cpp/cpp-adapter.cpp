#include <jni.h>
#include <fbjni/fbjni.h>
#include "SuperPrinterTcpOnLoad.hpp"

JNIEXPORT jint JNICALL JNI_OnLoad(JavaVM* vm, void*) {
  return facebook::jni::initialize(vm, []() {
    margelo::nitro::tcp::registerAllNatives();
  });
}
