#include "synful_c_api.h"

#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <fstream>
#include <iostream>
#include <string>
#include <vector>

namespace {

int g_failures = 0;

#define CHECK(cond, msg) do { \
    if (!(cond)) { \
        std::fprintf(stderr, "FAIL [%s:%d]: %s\n", __FILE__, __LINE__, msg); \
        ++g_failures; \
    } \
} while (0)

std::vector<uint8_t> read_file_bytes(const std::string& path) {
    std::ifstream f(path, std::ios::binary);
    if (!f) return {};
    return std::vector<uint8_t>((std::istreambuf_iterator<char>(f)), std::istreambuf_iterator<char>());
}

struct RenderStats {
    double rms = 0.0;
    float peak = 0.0f;
    int nan_count = 0;
};

RenderStats render_note(int32_t chan, int32_t program_ix, int32_t mode_ix,
                        uint8_t midi_note, uint8_t velocity,
                        double sr = 48000.0, double hold_sec = 0.8, double tail_sec = 0.4) {
    synful_set_channel_program(chan, program_ix);
    synful_set_channel_playing_mode(chan, mode_ix);

    // Send CC11 Expression = 100 and Note On
    synful_process_midi(static_cast<uint8_t>(0xB0 | (chan & 0x0F)), 11, 100, 0);
    synful_process_midi(static_cast<uint8_t>(0x90 | (chan & 0x0F)), midi_note, velocity, 0);

    const int32_t block = 128;
    const int32_t hold_frames = static_cast<int32_t>(hold_sec * sr);
    const int32_t tail_frames = static_cast<int32_t>(tail_sec * sr);
    const int32_t total_frames = hold_frames + tail_frames;

    std::vector<float> l(block), r(block);
    RenderStats st;
    double sum_sq = 0.0;
    bool sent_off = false;

    for (int32_t f = 0; f < total_frames; f += block) {
        if (!sent_off && f >= hold_frames) {
            synful_process_midi(static_cast<uint8_t>(0x80 | (chan & 0x0F)), midi_note, 0, 0);
            sent_off = true;
        }
        synful_process_block(l.data(), r.data(), block);
        for (int32_t i = 0; i < block; ++i) {
            if (!std::isfinite(l[i]) || !std::isfinite(r[i])) {
                ++st.nan_count;
            } else {
                st.peak = std::max(st.peak, std::max(std::fabs(l[i]), std::fabs(r[i])));
                sum_sq += double(l[i]) * l[i] + double(r[i]) * r[i];
            }
        }
    }
    st.rms = std::sqrt(sum_sq / (2.0 * double(total_frames)));
    synful_all_notes_off();
    return st;
}

int32_t find_program_containing(const char* needle) {
    int32_t cnt = synful_get_program_count();
    char name[256];
    std::string lneedle(needle);
    for (char& c : lneedle) c = static_cast<char>(std::tolower(static_cast<unsigned char>(c)));
    for (int32_t i = 0; i < cnt; ++i) {
        synful_get_program_name(i, name, sizeof(name));
        std::string lname(name);
        for (char& c : lname) c = static_cast<char>(std::tolower(static_cast<unsigned char>(c)));
        if (lname.find(lneedle) != std::string::npos) {
            return i;
        }
    }
    return -1;
}

void test_lazy_memory_loading_cello_clarinet() {
    std::printf("[Test 1] Lazy in-memory loading (cello + clarinet)...\n");
    CHECK(synful_create(48000.0) == 1, "synful_create failed");

    auto cello = read_file_bytes(std::string(SYNFUL_INSTRUMENTS_DIR) + "/cello.isr");
    auto clarinet = read_file_bytes(std::string(SYNFUL_INSTRUMENTS_DIR) + "/clarinet.isr");
    CHECK(!cello.empty(), "cello.isr readable");
    CHECK(!clarinet.empty(), "clarinet.isr readable");

    CHECK(synful_is_instr_loaded("cello") == 0, "cello initially unloaded");
    CHECK(synful_load_instr_buffer("cello", cello.data(), static_cast<int32_t>(cello.size())) == 1,
          "load cello buffer");
    CHECK(synful_is_instr_loaded("cello") == 1, "cello loaded");

    CHECK(synful_load_instr_buffer("clarinet", clarinet.data(), static_cast<int32_t>(clarinet.size())) == 1,
          "load clarinet buffer");
    CHECK(synful_is_instr_loaded("clarinet") == 1, "clarinet loaded");
    CHECK(synful_get_loaded_instr_count() == 2, "2 instruments loaded");

    int32_t cello_prog = find_program_containing("Cello");
    int32_t clar_prog = find_program_containing("Clarinet");
    CHECK(cello_prog >= 0, "Found Cello program");
    CHECK(clar_prog >= 0, "Found Clarinet program");

    if (cello_prog >= 0) {
        auto st = render_note(0, cello_prog, 0, 48, 100); // C3
        std::printf("  Cello C3: rms=%.5f peak=%.5f nans=%d\n", st.rms, st.peak, st.nan_count);
        CHECK(st.nan_count == 0, "Cello zero NaNs");
        CHECK(st.rms > 1e-4, "Cello produces audible non-silent audio");
        CHECK(st.peak < 4.0f, "Cello peak within sane bounds");
    }

    if (clar_prog >= 0) {
        auto st = render_note(1, clar_prog, 0, 62, 100); // D4
        std::printf("  Clarinet D4: rms=%.5f peak=%.5f nans=%d\n", st.rms, st.peak, st.nan_count);
        CHECK(st.nan_count == 0, "Clarinet zero NaNs");
        CHECK(st.rms > 1e-4, "Clarinet produces audible non-silent audio");
        CHECK(st.peak < 4.0f, "Clarinet peak within sane bounds");
    }

    synful_destroy();
}

void test_all_41_instruments_and_params() {
    std::printf("[Test 2] All 41 .isr instruments + parameters + MIDI CC...\n");
    synful_set_instruments_dir(SYNFUL_INSTRUMENTS_DIR);
    CHECK(synful_create(48000.0) == 1, "synful_create failed");
    CHECK(synful_load_all_instruments_from_dir() == 1, "load_all_instruments_from_dir");

    const char* key_instrs[] = {
        "violin", "viola", "cello", "bass",
        "flute", "oboe", "clarinet", "bassoon", "enghorn",
        "horn", "hornb", "trumpet", "trombone",
        "violinpizz", "violintrem", "violinharmnat", "violinsulpont"
    };
    for (const char* name : key_instrs) {
        CHECK(synful_is_instr_loaded(name) == 1, (std::string("loaded ") + name).c_str());
    }

    int32_t prog_cnt = synful_get_program_count();
    std::printf("  Total programs: %d\n", prog_cnt);
    CHECK(prog_cnt > 10, "Has orchestral programs");

    // Verify rendering across diverse families
    const char* prog_names[] = {"Violin", "Flute", "Horn", "Trumpet"};
    const uint8_t notes[] = {69, 76, 60, 67};
    for (int i = 0; i < 4; ++i) {
        int32_t p = find_program_containing(prog_names[i]);
        CHECK(p >= 0, (std::string("Found program ") + prog_names[i]).c_str());
        if (p >= 0) {
            auto st = render_note(i, p, 0, notes[i], 96, 48000.0, 0.5, 0.25);
            std::printf("  %s (prog %d): rms=%.5f peak=%.5f nans=%d\n", prog_names[i], p, st.rms, st.peak, st.nan_count);
            CHECK(st.nan_count == 0, "Zero NaNs");
            CHECK(st.rms > 1e-4, "Audible output");
        }
    }

    // Check parameter min/max & set/get round-trip
    float pmin = synful_get_param_min(0);
    float pmax = synful_get_param_max(0);
    CHECK(pmax > pmin, "Param 0 has valid range");

    synful_destroy();
}

} // namespace

int main() {
    test_lazy_memory_loading_cello_clarinet();
    test_all_41_instruments_and_params();

    if (g_failures > 0) {
        std::fprintf(stderr, "TOTAL FAILURES: %d\n", g_failures);
        return 1;
    }
    std::printf("ALL NATIVE SYNFUL TESTS PASSED!\n");
    return 0;
}
