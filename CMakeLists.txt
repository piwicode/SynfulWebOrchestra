cmake_minimum_required(VERSION 3.20)
project(SynfulWebOrchestra LANGUAGES C CXX)

set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
set(CMAKE_CXX_EXTENSIONS OFF)

option(SYNFUL_ENABLE_ASAN "Enable AddressSanitizer and UndefinedBehaviorSanitizer" OFF)
option(SYNFUL_ENABLE_SIMD128 "Enable WASM SIMD128 when building with Emscripten" ON)
option(SYNFUL_BUILD_TESTS "Build native C++ test suite" ON)
option(SYNFUL_BUILD_CLI "Build native offline MIDI-to-WAV CLI renderer" ON)

# ---------------------------------------------------------------------------
# FFTW 3.3.10 (single-precision fftw3f, static)
# ---------------------------------------------------------------------------
include(FetchContent)

set(ENABLE_FLOAT ON CACHE BOOL "" FORCE)
set(BUILD_SHARED_LIBS OFF CACHE BOOL "" FORCE)
set(BUILD_TESTS OFF CACHE BOOL "" FORCE)
set(ENABLE_THREADS OFF CACHE BOOL "" FORCE)
set(ENABLE_OPENMP OFF CACHE BOOL "" FORCE)
set(DISABLE_FORTRAN ON CACHE BOOL "" FORCE)
set(ENABLE_SSE OFF CACHE BOOL "" FORCE)
set(ENABLE_SSE2 OFF CACHE BOOL "" FORCE)
set(ENABLE_AVX OFF CACHE BOOL "" FORCE)
set(ENABLE_AVX2 OFF CACHE BOOL "" FORCE)

set(FFTW_LOCAL_TARBALL "${CMAKE_SOURCE_DIR}/.tools/deps/fftw-3.3.10.tar.gz")
if(EXISTS "${FFTW_LOCAL_TARBALL}")
  set(FFTW_URL "${FFTW_LOCAL_TARBALL}")
else()
  set(FFTW_URL "https://www.fftw.org/fftw-3.3.10.tar.gz")
endif()

# Suppress policy warning for FFTW's older cmake_minimum_required
set(CMAKE_POLICY_VERSION_MINIMUM 3.5)

FetchContent_Declare(
  fftw3
  URL "${FFTW_URL}"
  DOWNLOAD_EXTRACT_TIMESTAMP TRUE
)
FetchContent_MakeAvailable(fftw3)

if(EMSCRIPTEN AND SYNFUL_ENABLE_SIMD128)
  target_compile_options(fftw3f PRIVATE -O3 -msimd128)
elseif(EMSCRIPTEN)
  target_compile_options(fftw3f PRIVATE -O3)
endif()

# ---------------------------------------------------------------------------
# SynfulOrchestra Core DSP (ZERO edits to SynfulOrchestra/ submodule!)
# ---------------------------------------------------------------------------
set(SYNFUL_UPSTREAM_SRC "${CMAKE_SOURCE_DIR}/SynfulOrchestra/src")
set(SYNFUL_UPSTREAM_SOURCE "${CMAKE_SOURCE_DIR}/SynfulOrchestra/Source")

set(SYNFUL_UPSTREAM_CPPS
  ${SYNFUL_UPSTREAM_SRC}/BitQueue.cpp
  ${SYNFUL_UPSTREAM_SRC}/ChannelInterface.cpp
  ${SYNFUL_UPSTREAM_SRC}/ChannelNew.cpp
  ${SYNFUL_UPSTREAM_SRC}/ChannelOld.cpp
  ${SYNFUL_UPSTREAM_SRC}/codebook.cpp
  ${SYNFUL_UPSTREAM_SRC}/env.cpp
  ${SYNFUL_UPSTREAM_SRC}/Instr.cpp
  ${SYNFUL_UPSTREAM_SRC}/InstrAltStrings.cpp
  ${SYNFUL_UPSTREAM_SRC}/InstrBase.cpp
  ${SYNFUL_UPSTREAM_SRC}/InstrBrass.cpp
  ${SYNFUL_UPSTREAM_SRC}/InstrDefault.cpp
  ${SYNFUL_UPSTREAM_SRC}/InstrHarm.cpp
  ${SYNFUL_UPSTREAM_SRC}/InstrNew.cpp
  ${SYNFUL_UPSTREAM_SRC}/InstrOld.cpp
  ${SYNFUL_UPSTREAM_SRC}/InstrPizz.cpp
  ${SYNFUL_UPSTREAM_SRC}/InstrProgramPre24.cpp
  ${SYNFUL_UPSTREAM_SRC}/InstrSulpont.cpp
  ${SYNFUL_UPSTREAM_SRC}/InstrSupport.cpp
  ${SYNFUL_UPSTREAM_SRC}/InstrTrem.cpp
  ${SYNFUL_UPSTREAM_SRC}/Pitch2Freq.cpp
  ${SYNFUL_UPSTREAM_SRC}/Player.cpp
  ${SYNFUL_UPSTREAM_SRC}/Reverb.cpp
  ${SYNFUL_UPSTREAM_SRC}/SpecFrm.cpp
  ${SYNFUL_UPSTREAM_SRC}/SynfulEvent.cpp
  ${SYNFUL_UPSTREAM_SRC}/SynfulParams.cpp
  ${SYNFUL_UPSTREAM_SRC}/synrand.cpp
  ${SYNFUL_UPSTREAM_SRC}/SynthCore.cpp
  ${SYNFUL_UPSTREAM_SRC}/SynthWin.cpp
  ${SYNFUL_UPSTREAM_SRC}/VoiceAltStrings.cpp
  ${SYNFUL_UPSTREAM_SRC}/VoiceBrass.cpp
  ${SYNFUL_UPSTREAM_SRC}/VoiceDefault.cpp
  ${SYNFUL_UPSTREAM_SRC}/VoiceNew.cpp
  ${SYNFUL_UPSTREAM_SRC}/VoiceOld.cpp
)

# Platform replacement/shim files (keep SynfulOrchestra/ untouched)
set(SYNFUL_PLATFORM_CPPS
  ${CMAKE_SOURCE_DIR}/cpp/platform/InstrProgram_shim.cpp
  ${CMAKE_SOURCE_DIR}/cpp/platform/InstrLoad_portable.cpp
  ${CMAKE_SOURCE_DIR}/cpp/platform/synful_mutex_portable.cpp
  ${CMAKE_SOURCE_DIR}/cpp/platform/synful_messagebox_portable.cpp
  ${CMAKE_SOURCE_DIR}/cpp/platform/vsyn_simd.cpp
  ${CMAKE_SOURCE_DIR}/cpp/synful_c_api.cpp
)

add_library(synful_core STATIC
  ${SYNFUL_UPSTREAM_CPPS}
  ${SYNFUL_PLATFORM_CPPS}
)

target_include_directories(synful_core
  PUBLIC
    ${CMAKE_SOURCE_DIR}/cpp
    ${CMAKE_SOURCE_DIR}/cpp/platform
  PRIVATE
    ${SYNFUL_UPSTREAM_SRC}
    ${SYNFUL_UPSTREAM_SOURCE}
    ${fftw3_SOURCE_DIR}/api
)

target_compile_definitions(synful_core
  PRIVATE
    _JUCE
    _FFTW
    _EIGEN
)

# Force-include portable compat header for all SynfulOrchestra upstream files
target_compile_options(synful_core
  PRIVATE
    -include ${CMAKE_SOURCE_DIR}/cpp/platform/synful_compat.h
    -Wno-deprecated
    -Wno-deprecated-declarations
    -Wno-write-strings
    -Wno-unused-variable
    -Wno-unused-but-set-variable
    -Wno-sign-compare
    -Wno-reorder
    -Wno-switch
    -Wno-parentheses
    -Wno-format
)

if(EMSCRIPTEN)
  target_compile_options(synful_core PRIVATE -O3)
  if(SYNFUL_ENABLE_SIMD128)
    target_compile_options(synful_core PRIVATE -msimd128)
  endif()
else()
  if(SYNFUL_ENABLE_ASAN)
    target_compile_options(synful_core PUBLIC -fsanitize=address,undefined -fno-sanitize=vptr -fno-omit-frame-pointer -g)
    target_link_options(synful_core PUBLIC -fsanitize=address,undefined -fno-sanitize=vptr)
  endif()
endif()

target_link_libraries(synful_core PUBLIC fftw3f)

# ---------------------------------------------------------------------------
# Native CLI Renderer & C++ Tests
# ---------------------------------------------------------------------------
if(NOT EMSCRIPTEN)
  if(SYNFUL_BUILD_CLI)
    add_executable(synful_cli
      ${CMAKE_SOURCE_DIR}/cpp/cli/synful_render_cli.cpp
    )
    target_link_libraries(synful_cli PRIVATE synful_core)
  endif()

  if(SYNFUL_BUILD_TESTS)
    enable_testing()
    add_executable(synful_tests
      ${CMAKE_SOURCE_DIR}/tests/cpp/test_synful_core.cpp
    )
    target_link_libraries(synful_tests PRIVATE synful_core)
    target_compile_definitions(synful_tests PRIVATE
      SYNFUL_INSTRUMENTS_DIR="${CMAKE_SOURCE_DIR}/SynfulOrchestra/Instruments"
      SYNFUL_EXAMPLES_MIDI_DIR="${CMAKE_SOURCE_DIR}/SynfulOrchestra/Examples/Midi"
    )
    add_test(NAME synful_core_tests COMMAND synful_tests)
  endif()
endif()

# ---------------------------------------------------------------------------
# Emscripten WASM Target
# ---------------------------------------------------------------------------
if(EMSCRIPTEN)
  add_executable(synful_wasm
    ${CMAKE_SOURCE_DIR}/cpp/wasm/synful_wasm_entry.cpp
  )
  target_link_libraries(synful_wasm PRIVATE synful_core)
  set_target_properties(synful_wasm PROPERTIES
    SUFFIX ".mjs"
  )

  set(WASM_LINK_FLAGS
    "-O3"
    "-sMODULARIZE=1"
    "-sEXPORT_ES6=1"
    "-sENVIRONMENT=web,worker,node"
    "-sALLOW_MEMORY_GROWTH=1"
    "-sINITIAL_MEMORY=67108864"
    "-sMAXIMUM_MEMORY=536870912"
    "-sSTACK_SIZE=2097152"
    "-sNO_EXIT_RUNTIME=1"
    "-sFILESYSTEM=0"
    "-sEXPORTED_FUNCTIONS=['_malloc','_free','_synful_create','_synful_destroy','_synful_set_sample_rate','_synful_load_instr_buffer','_synful_is_instr_loaded','_synful_get_loaded_instr_count','_synful_process_midi','_synful_process_sysex','_synful_all_notes_off','_synful_kill','_synful_process_block','_synful_get_out_l_ptr','_synful_get_out_r_ptr','_synful_render_quantum','_synful_get_program_count','_synful_get_program_name','_synful_get_playing_mode_count','_synful_get_playing_mode_name','_synful_get_channel_program','_synful_get_channel_playing_mode','_synful_set_channel_program','_synful_set_channel_playing_mode','_synful_get_current_channel','_synful_set_current_channel','_synful_get_param','_synful_set_param','_synful_get_param_min','_synful_get_param_max','_synful_get_param_name','_synful_get_param_ix_in_gui_map','_synful_is_midi_active','_synful_get_dirty','_synful_set_dirty','_synful_load_default_program','_synful_save_default_program','_synful_get_keyswitch_start','_synful_set_keyswitch_start','_synful_get_patch','_synful_get_bank']"
    "-sEXPORTED_RUNTIME_METHODS=['HEAPU8','HEAPF32','UTF8ToString','stringToUTF8','lengthBytesUTF8']"
  )

  if(SYNFUL_ENABLE_SIMD128)
    list(APPEND WASM_LINK_FLAGS "-msimd128")
  endif()

  string(JOIN " " WASM_LINK_FLAGS_STR ${WASM_LINK_FLAGS})
  set_target_properties(synful_wasm PROPERTIES LINK_FLAGS "${WASM_LINK_FLAGS_STR}")
endif()
