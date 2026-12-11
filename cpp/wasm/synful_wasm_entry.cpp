#include "synful_c_api.h"
#include <emscripten.h>

namespace {
constexpr int32_t MAX_QUANTUM = 4096;
alignas(16) float g_out_l[MAX_QUANTUM];
alignas(16) float g_out_r[MAX_QUANTUM];
} // namespace

extern "C" {

EMSCRIPTEN_KEEPALIVE
float* synful_get_out_l_ptr(void) {
    return g_out_l;
}

EMSCRIPTEN_KEEPALIVE
float* synful_get_out_r_ptr(void) {
    return g_out_r;
}

EMSCRIPTEN_KEEPALIVE
int32_t synful_render_quantum(int32_t num_frames) {
    if (num_frames <= 0 || num_frames > MAX_QUANTUM) {
        return 0;
    }
    return synful_process_block(g_out_l, g_out_r, num_frames);
}

} // extern "C"
