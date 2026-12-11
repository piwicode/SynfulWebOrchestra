#include "SynfulMessageBox.h"
#include <cstdio>

void SynfulMessageBox(const char* message, const char* title,
                      const char* /*normal_button_text*/,
                      const char* /*alternate_button_text*/) {
    std::fprintf(stderr, "[Synful] %s: %s\n",
                 title ? title : "Notice",
                 message ? message : "");
}
