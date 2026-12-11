#ifndef SYNFUL_COMPAT_H
#define SYNFUL_COMPAT_H

// Force-included portability header so SynfulOrchestra/src/ compiles cleanly
// on Linux (g++/clang++) and Emscripten (WASM) with ZERO edits to the submodule.

#include <cstdint>
#include <cstddef>
#include <cstring>
#include <cstdlib>
#include <cstdio>
#include <cstdarg>
#include <cmath>
#include <climits>
#include <algorithm>

#if !defined(_WINDOWS) && !defined(_MAC)
#define ALIGNED_FLOAT_ARRAY(name, size, alignment)  float name[(size)] __attribute__((aligned(alignment)))
#define ALIGNED_INT16_ARRAY(name, size, alignment)  int16_t name[(size)] __attribute__((aligned(alignment)))
#define ALIGNED_UINT16_ARRAY(name, size, alignment) uint16_t name[(size)] __attribute__((aligned(alignment)))
#define ALIGNED_INT32_ARRAY(name, size, alignment)  int32_t name[(size)] __attribute__((aligned(alignment)))
#define ALIGNED_UINT8_ARRAY(name, size, alignment)  uint8_t name[(size)] __attribute__((aligned(alignment)))
#endif

// Portable replacement for legacy <strstream> if a toolchain lacks it
// (g++ and Emscripten libc++ still provide <strstream> under C++17).

#endif // SYNFUL_COMPAT_H
