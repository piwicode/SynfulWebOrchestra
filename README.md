# Synful Web Orchestra

A **WebAssembly + SIMD128 + WebAudio (`AudioWorklet`) + WebMIDI** port of [**Synful Orchestra**](https://www.synful.com) by Eric Lindemann, running directly in modern web browsers with zero edits to the upstream `SynfulOrchestra` submodule.

## Features
- **Single-Threaded WASM + SIMD128 (`AudioWorklet`):** 1.2 MB `.wasm` engine running >170× faster than real-time on orchestral quartets with bit-exact parity (`SNR = ∞ dB`) against the native C++ build.
- **WebMIDI Integration:** Plug in any MIDI controller (or bandoneon/wind controller) with Expression (CC11), Mod Wheel (CC1), Sustain (CC64), Pitch Bend, and Program Change support.
- **Lazy Instrument Streaming + IndexedDB Cache:** Auto-loads `cello.isr` + `clarinet.isr` (~7.7 MB) on startup and fetches any of the other 39 `.isr` instruments on demand.
- **Built-in Demo MIDI Player:** Play the included orchestral demos (`Horn Demo`, `Beethoven Quartet`, `Rite of Spring`, `Tristan`) or load any local `.mid` file.
- **Dual UI Pages:**
  - **Classic Control Panel (`/`):** Faithful 674×631 recreation of the original Synful Orchestra interface.
  - **Modern Studio UI (`/modern.html`):** Responsive dark studio layout with a 16-channel rack, 2D Acoustic Stage spatial pad, and instrument cache panel.

## Building Locally

### Prerequisites
- `cmake` (3.20+), `ninja`, `g++`, `python3`
- Emscripten SDK (`emsdk`) & Node.js (installed automatically into `.tools/emsdk` if desired)

```bash
# 1. Build native C++ & run tests
cmake --preset native && cmake --build --preset native
ctest --preset native --output-on-failure

# 2. Build WASM + SIMD128 module
source .tools/emsdk/emsdk_env.sh
emcmake cmake --preset wasm-release && cmake --build --preset wasm-release
cp build/wasm-release/synful_wasm.mjs build/wasm-release/synful_wasm.wasm web/public/wasm/

# 3. Verify Native-vs-WASM golden-master parity
node --test tests/wasm/parity.test.mjs

# 4. Run web dev server
cd web && npm install && npm run dev
```

## License & Attribution
- **Synful Web Orchestra** (this repository and the compiled WASM build linking FFTW 3.3.10) is released under the **GNU General Public License v3.0 or later** ([LICENSE](LICENSE)).
- **Synful Orchestra** DSP engine, instrument `.isr` files, MIDI examples, and logo are created by **Eric Lindemann** ([synful.com](https://www.synful.com), [`EricLindemann01/SynfulOrchestra`](https://github.com/EricLindemann01/SynfulOrchestra)) and used with his explicit open permission.
- **FFTW 3.3.10** is licensed under GPLv2+.
