// Zero-edit wrapper for SynfulOrchestra/src/InstrProgram.cpp
// Include all headers that check _JUCE before undefining _JUCE, so every class
// (CSynfulMutex, CSynthCore, etc.) has identical ABI across all translation units.

#include "StdAfx.h"
#include "utils.h"
#include "synful_mutex.h"
#include "SynthCore.h"
#include "InstrProgram.h"
#include <chrono>

#undef _JUCE
#define _MAC

static constexpr double kCFAbsoluteTimeIntervalSince1970 = 0.0;
static inline double CFAbsoluteTimeGetCurrent() {
    using namespace std::chrono;
    return duration<double>(system_clock::now().time_since_epoch()).count();
}

#include "../../SynfulOrchestra/src/InstrProgram.cpp"
