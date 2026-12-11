#include "synful_mutex.h"

#ifdef __EMSCRIPTEN__
// Single-threaded AudioWorklet WASM build: no-op mutex avoids pthread overhead.
CSynfulMutexObject::CSynfulMutexObject() : _critical_section(nullptr) {}
CSynfulMutexObject::~CSynfulMutexObject() {}
void CSynfulMutexObject::enter() {}
bool CSynfulMutexObject::tryEnter() { return true; }
void CSynfulMutexObject::exit() {}

CSynfulMutex::CSynfulMutex(CSynfulMutexObject& /*mutex_object*/) : _lock(nullptr) {}
CSynfulMutex::~CSynfulMutex() {}
#else
#include <mutex>

CSynfulMutexObject::CSynfulMutexObject() {
    _critical_section = new std::recursive_mutex();
}

CSynfulMutexObject::~CSynfulMutexObject() {
    delete static_cast<std::recursive_mutex*>(_critical_section);
    _critical_section = nullptr;
}

void CSynfulMutexObject::enter() {
    static_cast<std::recursive_mutex*>(_critical_section)->lock();
}

bool CSynfulMutexObject::tryEnter() {
    return static_cast<std::recursive_mutex*>(_critical_section)->try_lock();
}

void CSynfulMutexObject::exit() {
    static_cast<std::recursive_mutex*>(_critical_section)->unlock();
}

CSynfulMutex::CSynfulMutex(CSynfulMutexObject& mutex_object) {
    auto* m = static_cast<std::recursive_mutex*>(mutex_object._critical_section);
    m->lock();
    _lock = m;
}

CSynfulMutex::~CSynfulMutex() {
    if (_lock) {
        static_cast<std::recursive_mutex*>(_lock)->unlock();
        _lock = nullptr;
    }
}
#endif
