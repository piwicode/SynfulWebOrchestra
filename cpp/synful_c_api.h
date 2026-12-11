#ifndef SYNFUL_C_API_H
#define SYNFUL_C_API_H

#include <stdint.h>
#include <stddef.h>

#ifdef __cplusplus
extern "C" {
#endif

// Lifecycle
int32_t synful_create(double sample_rate);
void    synful_destroy(void);
void    synful_set_sample_rate(double sample_rate);

// Instrument loading
// Native filesystem helper (no-op in WASM with FILESYSTEM=0)
void    synful_set_instruments_dir(const char* dir_path);
int32_t synful_load_all_instruments_from_dir(void);

// In-memory lazy loader (works on both Native and WASM)
// name: e.g. "cello" or "cello.isr"
int32_t synful_load_instr_buffer(const char* name, const uint8_t* data, int32_t byte_len);
int32_t synful_is_instr_loaded(const char* name);
int32_t synful_get_loaded_instr_count(void);

// MIDI & Transport
int32_t synful_process_midi(uint8_t status, uint8_t data1, uint8_t data2, int32_t delta_frames);
void    synful_process_sysex(const uint8_t* data, int32_t byte_len);
void    synful_all_notes_off(void);
void    synful_kill(void);

// Audio rendering (non-interleaved stereo float buffers)
int32_t synful_process_block(float* out_l, float* out_r, int32_t num_frames);

// Programs & Playing Modes
int32_t synful_get_program_count(void);
int32_t synful_get_program_name(int32_t program_ix, char* out_buf, int32_t buf_len);
int32_t synful_get_playing_mode_count(int32_t program_ix);
int32_t synful_get_playing_mode_name(int32_t program_ix, int32_t mode_ix, char* out_buf, int32_t buf_len);
int32_t synful_get_patch(int32_t program_ix, int32_t mode_ix);
int32_t synful_get_bank(int32_t program_ix, int32_t mode_ix);

// Channels (0..15)
int32_t synful_get_channel_program(int32_t chan_ix);
int32_t synful_get_channel_playing_mode(int32_t chan_ix);
void    synful_set_channel_program(int32_t chan_ix, int32_t program_ix);
void    synful_set_channel_playing_mode(int32_t chan_ix, int32_t mode_ix);
int32_t synful_get_current_channel(void);
void    synful_set_current_channel(int32_t chan_ix);
int32_t synful_is_midi_active(int32_t chan_ix);
void    synful_load_default_program(int32_t chan_ix);
void    synful_save_default_program(int32_t chan_ix);

// Parameters
float   synful_get_param(int32_t param_ix, int32_t chan_ix);
void    synful_set_param(int32_t param_ix, float value, int32_t chan_ix);
float   synful_get_param_min(int32_t param_ix);
float   synful_get_param_max(int32_t param_ix);
int32_t synful_get_param_name(int32_t param_ix, int32_t program_ix, int32_t mode_ix, char* out_buf, int32_t buf_len);
int32_t synful_get_param_ix_in_gui_map(int32_t gui_slot_param_ix, int32_t program_ix, int32_t mode_ix);

// Misc state
int32_t synful_get_dirty(void);
void    synful_set_dirty(int32_t dirty);
int32_t synful_get_keyswitch_start(void);
void    synful_set_keyswitch_start(int32_t keyswitch_start);

#ifdef __cplusplus
}
#endif

#endif // SYNFUL_C_API_H
