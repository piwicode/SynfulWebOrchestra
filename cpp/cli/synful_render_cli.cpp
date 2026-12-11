// Offline MIDI-to-WAV renderer for SynfulOrchestra (native reference & golden-master generator)
#include "synful_c_api.h"

#include <algorithm>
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

struct MidiEvent {
    uint64_t tick = 0;
    double time_sec = 0.0;
    uint8_t status = 0;
    uint8_t d1 = 0;
    uint8_t d2 = 0;
    uint32_t order = 0;
};

struct TempoChange {
    uint64_t tick = 0;
    uint32_t us_per_quarter = 500000;
};

uint16_t read_be16(const uint8_t* p) {
    return static_cast<uint16_t>((p[0] << 8) | p[1]);
}

uint32_t read_be32(const uint8_t* p) {
    return (uint32_t(p[0]) << 24) | (uint32_t(p[1]) << 16) | (uint32_t(p[2]) << 8) | uint32_t(p[3]);
}

uint32_t read_vlq(const uint8_t* data, size_t size, size_t& pos) {
    uint32_t val = 0;
    for (int i = 0; i < 4 && pos < size; ++i) {
        uint8_t b = data[pos++];
        val = (val << 7) | (b & 0x7Fu);
        if ((b & 0x80u) == 0) break;
    }
    return val;
}

bool parse_smf(const std::string& path, std::vector<MidiEvent>& events) {
    std::ifstream f(path, std::ios::binary);
    if (!f) return false;
    std::vector<uint8_t> data((std::istreambuf_iterator<char>(f)), std::istreambuf_iterator<char>());
    if (data.size() < 14 || std::memcmp(data.data(), "MThd", 4) != 0) return false;

    uint32_t hdr_len = read_be32(data.data() + 4);
    uint16_t num_tracks = read_be16(data.data() + 10);
    uint16_t division = read_be16(data.data() + 12);
    if (division & 0x8000u) return false; // SMPTE not needed for orchestral demos
    double tpq = static_cast<double>(division);

    size_t pos = 8 + hdr_len;
    std::vector<TempoChange> tempos;
    tempos.push_back({0, 500000});
    uint32_t order = 0;

    for (uint16_t tr = 0; tr < num_tracks && pos + 8 <= data.size(); ++tr) {
        if (std::memcmp(data.data() + pos, "MTrk", 4) != 0) break;
        uint32_t trk_len = read_be32(data.data() + pos + 4);
        pos += 8;
        size_t end = std::min(data.size(), pos + trk_len);
        uint64_t tick = 0;
        uint8_t running_status = 0;

        while (pos < end) {
            tick += read_vlq(data.data(), end, pos);
            if (pos >= end) break;
            uint8_t status = data[pos];
            if (status < 0x80u) {
                status = running_status;
            } else {
                ++pos;
                if (status < 0xF0u) running_status = status;
            }

            if (status == 0xFFu) {
                if (pos >= end) break;
                uint8_t meta_type = data[pos++];
                uint32_t len = read_vlq(data.data(), end, pos);
                if (meta_type == 0x51u && len == 3 && pos + 3 <= end) {
                    uint32_t uspq = (uint32_t(data[pos]) << 16) | (uint32_t(data[pos + 1]) << 8) | uint32_t(data[pos + 2]);
                    tempos.push_back({tick, uspq});
                }
                pos = std::min(end, pos + len);
            } else if (status == 0xF0u || status == 0xF7u) {
                uint32_t len = read_vlq(data.data(), end, pos);
                pos = std::min(end, pos + len);
            } else {
                uint8_t hi = status & 0xF0u;
                uint8_t d1 = (pos < end) ? data[pos++] : 0;
                uint8_t d2 = 0;
                if (hi != 0xC0u && hi != 0xD0u) {
                    d2 = (pos < end) ? data[pos++] : 0;
                }
                events.push_back({tick, 0.0, status, d1, d2, order++});
            }
        }
        pos = end;
    }

    std::stable_sort(tempos.begin(), tempos.end(), [](const TempoChange& a, const TempoChange& b) {
        return a.tick < b.tick;
    });
    std::stable_sort(events.begin(), events.end(), [](const MidiEvent& a, const MidiEvent& b) {
        if (a.tick != b.tick) return a.tick < b.tick;
        return a.order < b.order;
    });

    // Convert ticks to seconds
    size_t ti = 0;
    uint64_t last_tick = 0;
    double cur_sec = 0.0;
    uint32_t cur_uspq = 500000;
    for (auto& ev : events) {
        while (ti + 1 < tempos.size() && tempos[ti + 1].tick <= ev.tick) {
            ++ti;
            cur_sec += (double(tempos[ti].tick - last_tick) / tpq) * (double(cur_uspq) * 1e-6);
            last_tick = tempos[ti].tick;
            cur_uspq = tempos[ti].us_per_quarter;
        }
        ev.time_sec = cur_sec + (double(ev.tick - last_tick) / tpq) * (double(cur_uspq) * 1e-6);
    }
    return true;
}

bool write_wav_f32(const std::string& path, const std::vector<float>& left, const std::vector<float>& right, uint32_t sr) {
    std::ofstream f(path, std::ios::binary);
    if (!f) return false;
    uint32_t num_frames = static_cast<uint32_t>(left.size());
    uint16_t channels = 2;
    uint16_t bits = 32;
    uint16_t fmt = 3; // IEEE float
    uint32_t data_bytes = num_frames * channels * sizeof(float);
    uint32_t riff_size = 36 + data_bytes;
    uint32_t byte_rate = sr * channels * sizeof(float);
    uint16_t block_align = channels * sizeof(float);

    f.write("RIFF", 4);
    f.write(reinterpret_cast<const char*>(&riff_size), 4);
    f.write("WAVEfmt ", 8);
    uint32_t fmt_size = 16;
    f.write(reinterpret_cast<const char*>(&fmt_size), 4);
    f.write(reinterpret_cast<const char*>(&fmt), 2);
    f.write(reinterpret_cast<const char*>(&channels), 2);
    f.write(reinterpret_cast<const char*>(&sr), 4);
    f.write(reinterpret_cast<const char*>(&byte_rate), 4);
    f.write(reinterpret_cast<const char*>(&block_align), 2);
    f.write(reinterpret_cast<const char*>(&bits), 2);
    f.write("data", 4);
    f.write(reinterpret_cast<const char*>(&data_bytes), 4);

    for (uint32_t i = 0; i < num_frames; ++i) {
        float lr[2] = { left[i], right[i] };
        f.write(reinterpret_cast<const char*>(lr), sizeof(lr));
    }
    return f.good();
}

} // namespace

int main(int argc, char** argv) {
    std::string instr_dir;
    std::string midi_path;
    std::string wav_out;
    double sample_rate = 48000.0;
    double max_seconds = 10.0;
    int32_t block_size = 128;

    for (int i = 1; i < argc; ++i) {
        std::string arg = argv[i];
        if (arg == "--instruments" && i + 1 < argc) instr_dir = argv[++i];
        else if (arg == "--midi" && i + 1 < argc) midi_path = argv[++i];
        else if (arg == "--out" && i + 1 < argc) wav_out = argv[++i];
        else if (arg == "--sr" && i + 1 < argc) sample_rate = std::stod(argv[++i]);
        else if (arg == "--seconds" && i + 1 < argc) max_seconds = std::stod(argv[++i]);
        else if (arg == "--block" && i + 1 < argc) block_size = std::stoi(argv[++i]);
    }

    if (instr_dir.empty() || midi_path.empty()) {
        std::cerr << "Usage: synful_cli --instruments <dir> --midi <file.mid> [--out <out.wav>] [--sr 48000] [--seconds 10]\n";
        return 1;
    }

    std::vector<MidiEvent> events;
    if (!parse_smf(midi_path, events)) {
        std::cerr << "Failed to parse MIDI file: " << midi_path << "\n";
        return 1;
    }

    synful_set_instruments_dir(instr_dir.c_str());
    if (!synful_create(sample_rate)) {
        std::cerr << "Failed to create SynfulCore\n";
        return 1;
    }
    synful_load_all_instruments_from_dir();

    int64_t total_frames = static_cast<int64_t>(max_seconds * sample_rate);
    std::vector<float> left(static_cast<size_t>(total_frames), 0.0f);
    std::vector<float> right(static_cast<size_t>(total_frames), 0.0f);

    size_t ev_idx = 0;
    int64_t nan_count = 0;
    double sum_sq = 0.0;
    float peak = 0.0f;

    for (int64_t frame = 0; frame < total_frames; frame += block_size) {
        int32_t n = static_cast<int32_t>(std::min<int64_t>(block_size, total_frames - frame));
        double block_end_sec = double(frame + n) / sample_rate;
        while (ev_idx < events.size() && events[ev_idx].time_sec < block_end_sec) {
            int32_t delta = static_cast<int32_t>(events[ev_idx].time_sec * sample_rate - double(frame));
            if (delta < 0) delta = 0;
            if (delta >= n) delta = n - 1;
            synful_process_midi(events[ev_idx].status, events[ev_idx].d1, events[ev_idx].d2, delta);
            ++ev_idx;
        }
        synful_process_block(left.data() + frame, right.data() + frame, n);
        for (int32_t i = 0; i < n; ++i) {
            float l = left[frame + i];
            float r = right[frame + i];
            if (!std::isfinite(l) || !std::isfinite(r)) {
                ++nan_count;
            } else {
                peak = std::max(peak, std::max(std::fabs(l), std::fabs(r)));
                sum_sq += double(l) * l + double(r) * r;
            }
        }
    }

    double rms = std::sqrt(sum_sq / (2.0 * double(total_frames)));
    if (!wav_out.empty()) {
        if (!write_wav_f32(wav_out, left, right, static_cast<uint32_t>(sample_rate))) {
            std::cerr << "Failed to write WAV: " << wav_out << "\n";
            synful_destroy();
            return 1;
        }
    }

    std::printf("{\"frames\":%lld,\"sr\":%.0f,\"events\":%zu,\"rms\":%.8f,\"peak\":%.8f,\"nans\":%lld}\n",
                static_cast<long long>(total_frames), sample_rate, ev_idx, rms, peak,
                static_cast<long long>(nan_count));

    synful_destroy();
    return (nan_count == 0) ? 0 : 2;
}
