// Portable + WASM SIMD128 implementation of SynfulOrchestra/src/vsyn.h
// Replaces SynfulOrchestra/src/vsyn.cpp without editing the upstream submodule.
// - Fixes upstream vsynZero_16u() bug (was sizeof(unsigned int) instead of sizeof(uint16_t)).
// - Eliminates Eigen dependency (pure C++17 + explicit WASM SIMD128 intrinsics).

#include "vsyn.h"
#include "StdAfx.h"
#include "global_defs.h"
#include "debug_globals.h"

#include <cmath>
#include <cstring>
#include <fftw3.h>

#if defined(__wasm_simd128__)
#include <wasm_simd128.h>
#endif

void vsynZero_32f(float* vdest, unsigned int cnt) {
    std::memset(vdest, 0, size_t(cnt) * sizeof(float));
}

void vsynZero_16u(uint16_t* vdest, unsigned int cnt) {
    // Upstream bugfix: sizeof(uint16_t), NOT sizeof(unsigned int)!
    std::memset(vdest, 0, size_t(cnt) * sizeof(uint16_t));
}

void vsynMulC_32f(float* vsrc, float scalar, float* vdest, unsigned int cnt) {
    unsigned int i = 0;
#if defined(__wasm_simd128__)
    const v128_t vs = wasm_f32x4_splat(scalar);
    for (; i + 4 <= cnt; i += 4) {
        v128_t a = wasm_v128_load(vsrc + i);
        wasm_v128_store(vdest + i, wasm_f32x4_mul(a, vs));
    }
#endif
    for (; i < cnt; ++i) {
        vdest[i] = vsrc[i] * scalar;
    }
}

void vsynMulC_16u_Sfs(uint16_t* vsrc, uint16_t scalar, uint16_t* vdest, unsigned int cnt, int32_t /*scaleFactor*/) {
    const uint32_t tscalar = uint32_t(scalar);
    for (unsigned int i = 0; i < cnt; ++i) {
        vdest[i] = uint16_t(uint32_t(vsrc[i]) * tscalar);
    }
}

void vsynMulC_32f_I(float scalar, float* vsrcdest, unsigned int cnt) {
    unsigned int i = 0;
#if defined(__wasm_simd128__)
    const v128_t vs = wasm_f32x4_splat(scalar);
    for (; i + 4 <= cnt; i += 4) {
        v128_t a = wasm_v128_load(vsrcdest + i);
        wasm_v128_store(vsrcdest + i, wasm_f32x4_mul(a, vs));
    }
#endif
    for (; i < cnt; ++i) {
        vsrcdest[i] *= scalar;
    }
}

void vsynMul_32f_I(float* vsrc, float* vsrcdest, unsigned int cnt) {
    unsigned int i = 0;
#if defined(__wasm_simd128__)
    for (; i + 4 <= cnt; i += 4) {
        v128_t a = wasm_v128_load(vsrc + i);
        v128_t b = wasm_v128_load(vsrcdest + i);
        wasm_v128_store(vsrcdest + i, wasm_f32x4_mul(b, a));
    }
#endif
    for (; i < cnt; ++i) {
        vsrcdest[i] *= vsrc[i];
    }
}

void vsynMul_32f(float* vsrc1, float* vsrc2, float* vdest, unsigned int cnt) {
    unsigned int i = 0;
#if defined(__wasm_simd128__)
    for (; i + 4 <= cnt; i += 4) {
        v128_t a = wasm_v128_load(vsrc1 + i);
        v128_t b = wasm_v128_load(vsrc2 + i);
        wasm_v128_store(vdest + i, wasm_f32x4_mul(a, b));
    }
#endif
    for (; i < cnt; ++i) {
        vdest[i] = vsrc1[i] * vsrc2[i];
    }
}

void vsynAddProductC_32f(float* vsrc, float scalar, float* vsrcdest, unsigned int cnt) {
    unsigned int i = 0;
#if defined(__wasm_simd128__)
    const v128_t vs = wasm_f32x4_splat(scalar);
    for (; i + 4 <= cnt; i += 4) {
        v128_t a = wasm_v128_load(vsrc + i);
        v128_t d = wasm_v128_load(vsrcdest + i);
        wasm_v128_store(vsrcdest + i, wasm_f32x4_add(d, wasm_f32x4_mul(a, vs)));
    }
#endif
    for (; i < cnt; ++i) {
        vsrcdest[i] += vsrc[i] * scalar;
    }
}

void vsynAddProduct_32f(float* vsrc1, float* vsrc2, float* vsrcdest, unsigned int cnt) {
    unsigned int i = 0;
#if defined(__wasm_simd128__)
    for (; i + 4 <= cnt; i += 4) {
        v128_t a = wasm_v128_load(vsrc1 + i);
        v128_t b = wasm_v128_load(vsrc2 + i);
        v128_t d = wasm_v128_load(vsrcdest + i);
        wasm_v128_store(vsrcdest + i, wasm_f32x4_add(d, wasm_f32x4_mul(a, b)));
    }
#endif
    for (; i < cnt; ++i) {
        vsrcdest[i] += vsrc1[i] * vsrc2[i];
    }
}

void vsynDotProduct_vv_32f(const float* vsrc1, const float* vsrc2, unsigned int cnt, float* sdest) {
    float acc = 0.0f;
    unsigned int i = 0;
#if defined(__wasm_simd128__)
    v128_t vacc = wasm_f32x4_splat(0.0f);
    for (; i + 4 <= cnt; i += 4) {
        v128_t a = wasm_v128_load(vsrc1 + i);
        v128_t b = wasm_v128_load(vsrc2 + i);
        vacc = wasm_f32x4_add(vacc, wasm_f32x4_mul(a, b));
    }
    acc = wasm_f32x4_extract_lane(vacc, 0)
        + wasm_f32x4_extract_lane(vacc, 1)
        + wasm_f32x4_extract_lane(vacc, 2)
        + wasm_f32x4_extract_lane(vacc, 3);
#endif
    for (; i < cnt; ++i) {
        acc += vsrc1[i] * vsrc2[i];
    }
    *sdest = acc;
}

void vsyn_fftwf_FFTInv_I(float* vcsrcdest, fftwf_plan* plan) {
    fftwf_execute_dft_c2r(*plan, reinterpret_cast<fftwf_complex*>(vcsrcdest), vcsrcdest);
}

void vsynSinCos_32f_A21(float* vsrc, float* vsin_dest, float* vcos_dest, unsigned int cnt) {
    for (unsigned int i = 0; i < cnt; ++i) {
        const float x = vsrc[i];
        vsin_dest[i] = std::sin(x);
        vcos_dest[i] = std::cos(x);
    }
}

void vsynCopy_32f(float* vsrc, float* vdest, unsigned int cnt) {
    std::memcpy(vdest, vsrc, size_t(cnt) * sizeof(float));
}

void vsynCopy_16s(int16_t* vsrc, int16_t* vdest, unsigned int cnt) {
    std::memcpy(vdest, vsrc, size_t(cnt) * sizeof(int16_t));
}

void vsynCopy_16u(uint16_t* vsrc, uint16_t* vdest, unsigned int cnt) {
    std::memcpy(vdest, vsrc, size_t(cnt) * sizeof(uint16_t));
}

void vsynMove_32f(float* vsrc, float* vdest, unsigned int cnt) {
    std::memmove(vdest, vsrc, size_t(cnt) * sizeof(float));
}

void vsynSet_32f(float ssrc, float* vdest, unsigned int cnt) {
    unsigned int i = 0;
#if defined(__wasm_simd128__)
    const v128_t vs = wasm_f32x4_splat(ssrc);
    for (; i + 4 <= cnt; i += 4) {
        wasm_v128_store(vdest + i, vs);
    }
#endif
    for (; i < cnt; ++i) {
        vdest[i] = ssrc;
    }
}

void vsynPowx_32f_A11(float* vsrc, float expon, float* vdest, unsigned int cnt, float* /*work_buf*/) {
    for (unsigned int i = 0; i < cnt; ++i) {
        vdest[i] = std::pow(vsrc[i], expon);
    }
}

void vsynSampleDown_32f(float* vsrc, int srclen, float* vdest, int factor) {
    int cnt = 0;
    float* tvdest = vdest;
    while (cnt < srclen) {
        *tvdest++ = vsrc[cnt];
        cnt += factor;
    }
}

void vsynRms_32f(float* vsrc, float* sdest, unsigned int cnt) {
    // Matches upstream Eigen Map<VectorXf>(vsrc, cnt).norm() (L2 norm)
    float dot = 0.0f;
    vsynDotProduct_vv_32f(vsrc, vsrc, cnt, &dot);
    *sdest = std::sqrt(dot);
}
