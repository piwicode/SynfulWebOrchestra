#include "synful_c_api.h"
#include "SynthCore.h"
#include "SynfulProcessorI.h"
#include "InstrLoad_portable.h"

#include <cstring>
#include <string>

namespace {

class HeadlessProcessor : public ISynfulProcessor {
public:
    void suspend_processing(const bool /*shouldBeSuspended*/) override {}
};

HeadlessProcessor g_processor;
CSynthCore* g_core = nullptr;
int32_t g_loaded_count = 0;

} // namespace

extern "C" {

int32_t synful_create(double sample_rate) {
    if (g_core != nullptr) {
        synful_destroy();
    }
    g_core = SynthCoreCreateInstance(&g_processor);
    if (!g_core) {
        return 0;
    }
    g_core->set_fs(sample_rate);
    g_core->on_start(0);
    return 1;
}

void synful_destroy(void) {
    if (g_core != nullptr) {
        SynthCoreDeleteInstance(g_core);
        g_core = nullptr;
    }
    CSynthCore::clear_instrs();
    synful_clear_memory_isrs();
    g_loaded_count = 0;
}

void synful_set_sample_rate(double sample_rate) {
    if (g_core) {
        g_core->set_fs(sample_rate);
    }
}

void synful_set_instruments_dir(const char* dir_path) {
    if (dir_path) {
        synful_set_instr_base_dir(dir_path);
    }
}

int32_t synful_load_all_instruments_from_dir(void) {
    if (!g_core) return 0;
    CSynthCore::load_instrs();
    g_core->update_instr_ptrs();
    return 1;
}

int32_t synful_load_instr_buffer(const char* name, const uint8_t* data, int32_t byte_len) {
    if (!g_core || !name || !data || byte_len <= 0) {
        return 0;
    }
    std::string key(name);
    // Strip .isr if caller passed filename
    if (key.size() > 4 && key.compare(key.size() - 4, 4, ".isr") == 0) {
        key.resize(key.size() - 4);
    }
    if (g_core->find_instr(key) != nullptr) {
        return 1; // Already loaded
    }

    synful_register_memory_isr(key, data, static_cast<size_t>(byte_len));
    CSynthCore::load_instrs();
    synful_unregister_memory_isr(key);

    bool ok = (g_core->find_instr(key) != nullptr);
    if (ok) {
        g_core->update_instr_ptrs();
        ++g_loaded_count;
    }
    return ok ? 1 : 0;
}

int32_t synful_is_instr_loaded(const char* name) {
    if (!g_core || !name) return 0;
    std::string key(name);
    if (key.size() > 4 && key.compare(key.size() - 4, 4, ".isr") == 0) {
        key.resize(key.size() - 4);
    }
    return g_core->find_instr(key) != nullptr ? 1 : 0;
}

int32_t synful_get_loaded_instr_count(void) {
    return g_loaded_count;
}

int32_t synful_process_midi(uint8_t status, uint8_t data1, uint8_t data2, int32_t delta_frames) {
    if (!g_core) return 0;
    int8_t midi[4] = {
        static_cast<int8_t>(status),
        static_cast<int8_t>(data1),
        static_cast<int8_t>(data2),
        0
    };
    CSynfulPositionInfo pos;
    pos._tempo = 120.0f;
    pos._time_in_secs = 0.0f;
    pos._beat = 0.0f;
    return g_core->process_event(midi, delta_frames, 0, &pos);
}

void synful_process_sysex(const uint8_t* data, int32_t byte_len) {
    if (g_core && data && byte_len > 0) {
        g_core->process_sysex(data, byte_len);
    }
}

void synful_all_notes_off(void) {
    if (g_core) {
        g_core->kill_all();
    }
}

void synful_kill(void) {
    if (g_core) {
        g_core->kill();
    }
}

int32_t synful_process_block(float* out_l, float* out_r, int32_t num_frames) {
    if (!g_core || !out_l || !out_r || num_frames <= 0) {
        return 0;
    }
    std::memset(out_l, 0, static_cast<size_t>(num_frames) * sizeof(float));
    std::memset(out_r, 0, static_cast<size_t>(num_frames) * sizeof(float));
    float* outputs[2] = { out_l, out_r };
    return g_core->process(outputs, num_frames, 2, false, -1.0) ? 1 : 0;
}

int32_t synful_get_program_count(void) {
    return g_core ? g_core->get_program_cnt() : 0;
}

int32_t synful_get_program_name(int32_t program_ix, char* out_buf, int32_t buf_len) {
    if (!g_core || !out_buf || buf_len <= 0) return 0;
    char tmp[256] = {0};
    g_core->get_program_name(program_ix, tmp);
    std::strncpy(out_buf, tmp, static_cast<size_t>(buf_len - 1));
    out_buf[buf_len - 1] = '\0';
    return static_cast<int32_t>(std::strlen(out_buf));
}

int32_t synful_get_playing_mode_count(int32_t program_ix) {
    return g_core ? g_core->get_playing_mode_cnt(program_ix) : 0;
}

int32_t synful_get_playing_mode_name(int32_t program_ix, int32_t mode_ix, char* out_buf, int32_t buf_len) {
    if (!g_core || !out_buf || buf_len <= 0) return 0;
    char tmp[256] = {0};
    g_core->get_playing_mode_name(program_ix, mode_ix, tmp);
    std::strncpy(out_buf, tmp, static_cast<size_t>(buf_len - 1));
    out_buf[buf_len - 1] = '\0';
    return static_cast<int32_t>(std::strlen(out_buf));
}

int32_t synful_get_patch(int32_t program_ix, int32_t mode_ix) {
    return g_core ? static_cast<int32_t>(g_core->get_patch(program_ix, mode_ix)) : -1;
}

int32_t synful_get_bank(int32_t program_ix, int32_t mode_ix) {
    return g_core ? static_cast<int32_t>(g_core->get_bank(program_ix, mode_ix)) : -1;
}

int32_t synful_get_channel_program(int32_t chan_ix) {
    if (!g_core) return -1;
    int32_t mode_ix = 0;
    return g_core->get_program_ix(chan_ix, &mode_ix);
}

int32_t synful_get_channel_playing_mode(int32_t chan_ix) {
    if (!g_core) return 0;
    int32_t mode_ix = 0;
    g_core->get_program_ix(chan_ix, &mode_ix);
    return mode_ix;
}

void synful_set_channel_program(int32_t chan_ix, int32_t program_ix) {
    if (g_core) g_core->set_channel_program(chan_ix, program_ix);
}

void synful_set_channel_playing_mode(int32_t chan_ix, int32_t mode_ix) {
    if (g_core) g_core->set_channel_playing_mode(chan_ix, mode_ix);
}

int32_t synful_get_current_channel(void) {
    return g_core ? g_core->get_current_chan_ix() : 0;
}

void synful_set_current_channel(int32_t chan_ix) {
    if (g_core) g_core->set_current_chan_ix(chan_ix);
}

int32_t synful_is_midi_active(int32_t chan_ix) {
    return (g_core && g_core->is_midi_active(chan_ix)) ? 1 : 0;
}

void synful_load_default_program(int32_t chan_ix) {
    if (g_core) g_core->load_default_program(chan_ix);
}

void synful_save_default_program(int32_t chan_ix) {
    if (g_core) g_core->save_default_program(chan_ix);
}

float synful_get_param(int32_t param_ix, int32_t chan_ix) {
    return g_core ? g_core->get_param(param_ix, chan_ix, -1, -1) : 0.0f;
}

void synful_set_param(int32_t param_ix, float value, int32_t chan_ix) {
    if (g_core) g_core->set_param(param_ix, value, chan_ix, -1, -1, true);
}

float synful_get_param_min(int32_t param_ix) {
    return g_core ? g_core->get_param_min(param_ix) : 0.0f;
}

float synful_get_param_max(int32_t param_ix) {
    return g_core ? g_core->get_param_max(param_ix) : 1.0f;
}

int32_t synful_get_param_name(int32_t param_ix, int32_t program_ix, int32_t mode_ix, char* out_buf, int32_t buf_len) {
    if (!g_core || !out_buf || buf_len <= 0) return 0;
    char tmp[256] = {0};
    g_core->get_param_name(static_cast<ParamIx>(param_ix), tmp, mode_ix, program_ix);
    std::strncpy(out_buf, tmp, static_cast<size_t>(buf_len - 1));
    out_buf[buf_len - 1] = '\0';
    return static_cast<int32_t>(std::strlen(out_buf));
}

int32_t synful_get_param_ix_in_gui_map(int32_t gui_slot_param_ix, int32_t program_ix, int32_t mode_ix) {
    if (!g_core) return -1;
    return static_cast<int32_t>(g_core->get_param_ix_in_gui_map(
        static_cast<ParamIx>(gui_slot_param_ix), program_ix, mode_ix));
}

int32_t synful_get_dirty(void) {
    return g_core ? g_core->get_dirty() : 0;
}

void synful_set_dirty(int32_t dirty) {
    if (g_core) g_core->set_dirty(dirty);
}

int32_t synful_get_keyswitch_start(void) {
    return g_core ? static_cast<int32_t>(g_core->get_keyswitch_start()) : 0;
}

void synful_set_keyswitch_start(int32_t keyswitch_start) {
    if (g_core) g_core->set_keyswitch_start(static_cast<int8_t>(keyswitch_start));
}

} // extern "C"
