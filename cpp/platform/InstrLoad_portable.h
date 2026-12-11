#ifndef SYNFUL_INSTR_LOAD_PORTABLE_H
#define SYNFUL_INSTR_LOAD_PORTABLE_H

#include <cstddef>
#include <cstdint>
#include <string>

// Set a filesystem base directory for loading .isr files (used by native CLI/tests).
void synful_set_instr_base_dir(const std::string& dir);

// Register an in-memory .isr buffer for a given instrument name (e.g. "cello" or "cello.isr").
// Consumed on the next LoadFromIsrfile() call (triggered via CSynthCore::load_instrs()).
void synful_register_memory_isr(const std::string& instr_name, const uint8_t* data, size_t len);
void synful_unregister_memory_isr(const std::string& instr_name);
void synful_clear_memory_isrs();

#endif // SYNFUL_INSTR_LOAD_PORTABLE_H
