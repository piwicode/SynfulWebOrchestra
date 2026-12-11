// Portable replacement for SynfulOrchestra/src/InstrLoad.cpp
// Supports both configurable filesystem base directories (native tests/CLI)
// and zero-filesystem in-memory .isr buffers (Emscripten WASM / AudioWorklet).

#include "StdAfx.h"
#include "global_defs.h"
#include "debug_globals.h"
#include "utils.h"
#include "Instr.h"
#include "InstrOld.h"
#include "InstrNew.h"
#include "InstrPizz.h"
#include "InstrTrem.h"
#include "InstrHarm.h"
#include "InstrSulpont.h"
#include "InstrProgram.h"
#include "InstrBrass.h"
#include "InstrLoad_portable.h"

#include <fstream>
#include <istream>
#include <streambuf>
#include <unordered_map>

namespace {

struct MemBuf : std::streambuf {
    MemBuf(const char* begin, size_t len) {
        char* p = const_cast<char*>(begin);
        setg(p, p, p + len);
    }
protected:
    pos_type seekoff(off_type off, std::ios_base::seekdir dir, std::ios_base::openmode which) override {
        if (!(which & std::ios_base::in)) return pos_type(off_type(-1));
        char* target = nullptr;
        if (dir == std::ios_base::beg) target = eback() + off;
        else if (dir == std::ios_base::cur) target = gptr() + off;
        else if (dir == std::ios_base::end) target = egptr() + off;
        if (target < eback() || target > egptr()) return pos_type(off_type(-1));
        setg(eback(), target, egptr());
        return pos_type(gptr() - eback());
    }
    pos_type seekpos(pos_type pos, std::ios_base::openmode which) override {
        return seekoff(off_type(pos), std::ios_base::beg, which);
    }
};

struct MemEntry {
    const uint8_t* data = nullptr;
    size_t len = 0;
};

std::string g_base_dir;
std::unordered_map<std::string, MemEntry> g_mem_isrs;

std::string normalize_instr_key(const std::string& path_or_name) {
    // Strip directory prefix
    size_t slash = path_or_name.find_last_of("/\\");
    std::string base = (slash == std::string::npos) ? path_or_name : path_or_name.substr(slash + 1);
    // Strip .isr suffix if present
    if (base.size() > 4 && base.compare(base.size() - 4, 4, ".isr") == 0) {
        base.resize(base.size() - 4);
    }
    return base;
}

CInstr* load_from_stream(std::istream& is, const std::string& logical_path) {
    float version = 0.0f;
    read_val(is, version);
    if (!is) {
        return nullptr;
    }

    CInstr* instr = nullptr;
    if (version < ((LAST_OLD_INSTR_VERSION + float(.1)) - float(.0001))) {
        instr = new CInstrOld;
    } else {
        int16_t instr_family = 0;
        read_val(is, instr_family);
        switch (instr_family) {
            case INSTR_FAMILY_PLUCKED_STRING:
                instr = new CInstrPizz;
                break;
            case INSTR_FAMILY_TREM_STRING:
                instr = new CInstrTrem;
                break;
            case INSTR_FAMILY_HARM_STRING:
                instr = new CInstrHarm;
                break;
            case INSTR_FAMILY_SULPONT:
                instr = new CInstrSulpont;
                break;
            case INSTR_FAMILY_BRASS:
                instr = new CInstrBrass;
                break;
            default:
                SYNASSERT(0);
                instr = new CInstrBase;
                break;
        }
        instr->set_instr_family(instr_family);
    }
    instr->set_version(version);
    instr->read_from_stream(is);

    instr->set_path(logical_path);
    std::string instr_name = instr->calc_instr_name();
    instr->set_instr_name(instr_name);
    instr->init_instr_runtime();
    return instr;
}

} // namespace

void synful_set_instr_base_dir(const std::string& dir) {
    g_base_dir = dir;
    if (!g_base_dir.empty() && g_base_dir.back() != '/') {
        g_base_dir.push_back('/');
    }
}

void synful_register_memory_isr(const std::string& instr_name, const uint8_t* data, size_t len) {
    g_mem_isrs[normalize_instr_key(instr_name)] = MemEntry{data, len};
}

void synful_unregister_memory_isr(const std::string& instr_name) {
    g_mem_isrs.erase(normalize_instr_key(instr_name));
}

void synful_clear_memory_isrs() {
    g_mem_isrs.clear();
}

CInstr* LoadFromIsrfile(string& instr_path) {
    const std::string key = normalize_instr_key(instr_path);

    // 1. Check in-memory buffer registry first (primary path for WASM / on-demand loading)
    auto it = g_mem_isrs.find(key);
    if (it != g_mem_isrs.end() && it->second.data != nullptr && it->second.len > 0) {
        MemBuf buf(reinterpret_cast<const char*>(it->second.data), it->second.len);
        std::istream is(&buf);
        std::string logical_path = "/instruments/" + key + ".isr";
        return load_from_stream(is, logical_path);
    }

    // 2. Fall back to filesystem (native CLI / tests)
#ifndef __EMSCRIPTEN__
    std::string full_path = instr_path;
    if (!g_base_dir.empty() && !instr_path.empty() && instr_path[0] != '/') {
        full_path = g_base_dir + instr_path;
    }
    std::ifstream is(full_path.c_str(), std::ios::in | std::ios::binary);
    if (is.fail()) {
        return nullptr;
    }
    CInstr* instr = load_from_stream(is, full_path);
    is.close();
    return instr;
#else
    return nullptr;
#endif
}
