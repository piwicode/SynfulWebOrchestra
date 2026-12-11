#!/usr/bin/env python3
"""Extract embedded PNG logo from SynfulOrchestra/Source/SynfulEditor.cpp without modifying the submodule."""
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
EDITOR_CPP = ROOT / "SynfulOrchestra" / "Source" / "SynfulEditor.cpp"
OUT_PNG = ROOT / "web" / "public" / "assets" / "synfulControlPanelLogo.png"

src = EDITOR_CPP.read_text(encoding="latin1")
m = re.search(r"static const unsigned char resource_SynfulEditor_synfulControlPanelLogo_png\[\]\s*=\s*\{([^}]+)\};", src, re.S)
if not m:
    raise RuntimeError("Could not locate synfulControlPanelLogo_png binary array in SynfulEditor.cpp")

nums = [int(x.strip()) for x in m.group(1).split(",") if x.strip()]
# Strip trailing null terminator if Projucer added one beyond PNG IEND
raw = bytes(nums)
iend = raw.find(b"IEND")
if iend != -1:
    raw = raw[: iend + 8]

OUT_PNG.parent.mkdir(parents=True, exist_ok=True)
OUT_PNG.write_bytes(raw)
print(f"Extracted {len(raw)} bytes -> {OUT_PNG}")
