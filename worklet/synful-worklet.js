// AudioWorkletProcessor hosting SynfulOrchestra single-threaded WASM + SIMD128
import './worklet-polyfills.js';
import createSynfulModule from '../wasm/synful_wasm.mjs';

const GUI_MAPPED_SLOTS = [161, 162, 163, 164, 165, 166, 167, 168, 169, 170];
const TRACKED_PARAMS = [
  67, // EXPRESSION
  70, // TUNE_ORCHESTRA
  138, 139, 140, // ROOM W/L/H
  141, 142, // LISTENER X/Y
  51, 52, // PLAYER X/Y
  24, // ABSORB
  55, // NUM_PLAYERS
  53, 54, 25, 9, 26, 18, 19, // SPREADS & DETUNE
  56, // LOCALIZATION_MODE
  143, 144, // GOLDEN_RATIO, CONSTRAIN_RATIO
  79, 146, 147, 150, 58, // TOGGLES
];

// Room/listener are synth-level params: CSynthCore::get_param_min/max only knows
// TUNE_ORCHESTRA at that level and returns 0 for these, which gives UI controls a
// 0..0 range. Ranges mirror CSynthCore::set_param clamping (MIN/MAX_ROOM_DIM = 1/99 m).
// Adding this offset to a param index addresses its MIDI CC assignment
// (PARAM_IX_MIDI_CC category: 2 * MAX_BASIC_PARAMS). Value: -1 = off, 0-127 = CC,
// 128 = channel pressure, 129 = aftertouch.
const MIDI_CC_PARAM_OFFSET = 4096;
// Fixed (non-GUI-mapped) params whose CC assignment the UI shows.
const CC_ASSIGNABLE_PARAMS = new Set([67]); // EXPRESSION

const SYNTH_PARAM_RANGES = {
  138: [1, 99], // ROOM_SIZE_W
  139: [1, 99], // ROOM_SIZE_L
  140: [1, 99], // ROOM_SIZE_H
  141: [-49, 49], // LISTENER_LOC_X (±MAX_ROOM_DIM/2, integer division)
  142: [1, 99], // LISTENER_LOC_Y
};

class SynfulWorkletProcessor extends AudioWorkletProcessor {
  constructor(options) {
    super();
    this.mod = null;
    this.ready = false;
    this.outLPtr = 0;
    this.outRPtr = 0;
    this.pendingMessages = [];
    this.ledCounter = 0;

    this.port.onmessage = (ev) => {
      if (!this.ready) {
        this.pendingMessages.push(ev.data);
        return;
      }
      this.handleMessage(ev.data);
    };

    const wasmBinary = options?.processorOptions?.wasmBinary;
    this.initWasm(wasmBinary);
  }

  async initWasm(wasmBinary) {
    try {
      this.mod = await createSynfulModule({
        instantiateWasm: (imports, receiveInstance) => {
          WebAssembly.instantiate(wasmBinary, imports)
            .then((result) => receiveInstance(result.instance, result.module))
            .catch((err) => this.port.postMessage({ type: 'error', message: String(err) }));
          return {};
        },
        print: () => {},
        printErr: () => {},
      });
      this.mod._synful_create(sampleRate);
      this.outLPtr = this.mod._synful_get_out_l_ptr();
      this.outRPtr = this.mod._synful_get_out_r_ptr();
      this.ready = true;

      for (const msg of this.pendingMessages) {
        this.handleMessage(msg);
      }
      this.pendingMessages = [];

      this.port.postMessage({
        type: 'ready',
        sampleRate,
        programs: this.readProgramList(),
      });
      this.postFullState();
    } catch (err) {
      this.port.postMessage({ type: 'error', message: String(err) });
    }
  }

  readString(fn) {
    const ptr = this.mod._malloc(256);
    fn(ptr, 256);
    const s = this.mod.UTF8ToString(ptr);
    this.mod._free(ptr);
    return s;
  }

  readProgramList() {
    const count = this.mod._synful_get_program_count();
    const list = [];
    for (let i = 0; i < count; i++) {
      const name = this.readString((p, n) => this.mod._synful_get_program_name(i, p, n));
      const modeCount = this.mod._synful_get_playing_mode_count(i);
      const modes = [];
      for (let m = 0; m < modeCount; m++) {
        modes.push(this.readString((p, n) => this.mod._synful_get_playing_mode_name(i, m, p, n)));
      }
      list.push({
        index: i,
        name,
        patch: this.mod._synful_get_patch(i, 0),
        bank: this.mod._synful_get_bank(i, 0),
        modes,
      });
    }
    return list;
  }

  postFullState() {
    if (!this.ready) return;
    const currentChannel = this.mod._synful_get_current_channel();
    const channels = [];
    for (let c = 0; c < 16; c++) {
      channels.push({
        index: c,
        programIx: this.mod._synful_get_channel_program(c),
        modeIx: this.mod._synful_get_channel_playing_mode(c),
        midiActive: this.mod._synful_is_midi_active(c) === 1,
      });
    }

    const curProg = channels[currentChannel]?.programIx ?? 0;
    const curMode = channels[currentChannel]?.modeIx ?? 0;

    const guiFaders = GUI_MAPPED_SLOTS.map((slotIx) => {
      const mappedIx = this.mod._synful_get_param_ix_in_gui_map(slotIx, curProg, curMode);
      if (mappedIx < 0) {
        return { slotIx, mappedIx: -1, name: '', value: 0, min: 0, max: 1, midiCc: -1 };
      }
      const name = this.readString((p, n) =>
        this.mod._synful_get_param_name(mappedIx, curProg, curMode, p, n)
      );
      return {
        slotIx,
        mappedIx,
        name,
        value: this.mod._synful_get_param(mappedIx, currentChannel),
        min: this.mod._synful_get_param_min(mappedIx),
        max: this.mod._synful_get_param_max(mappedIx),
        midiCc: Math.round(this.mod._synful_get_param(mappedIx + MIDI_CC_PARAM_OFFSET, currentChannel)),
      };
    });

    const params = {};
    for (const pIx of TRACKED_PARAMS) {
      const range = SYNTH_PARAM_RANGES[pIx];
      params[pIx] = {
        value: this.mod._synful_get_param(pIx, currentChannel),
        min: range ? range[0] : this.mod._synful_get_param_min(pIx),
        max: range ? range[1] : this.mod._synful_get_param_max(pIx),
      };
      if (CC_ASSIGNABLE_PARAMS.has(pIx)) {
        params[pIx].midiCc = Math.round(this.mod._synful_get_param(pIx + MIDI_CC_PARAM_OFFSET, currentChannel));
      }
    }

    this.port.postMessage({
      type: 'state',
      currentChannel,
      channels,
      guiFaders,
      params,
      keyswitchStart: this.mod._synful_get_keyswitch_start(),
    });
  }

  handleMessage(msg) {
    if (!this.mod || !msg) return;
    switch (msg.type) {
      case 'loadInstr': {
        const bytes = new Uint8Array(msg.buffer);
        const name = String(msg.name);
        const nameLen = this.mod.lengthBytesUTF8(name) + 1;
        const namePtr = this.mod._malloc(nameLen);
        this.mod.stringToUTF8(name, namePtr, nameLen);
        const dataPtr = this.mod._malloc(bytes.length);
        this.mod.HEAPU8.set(bytes, dataPtr);
        const ok = this.mod._synful_load_instr_buffer(namePtr, dataPtr, bytes.length);
        this.mod._free(dataPtr);
        this.mod._free(namePtr);
        this.port.postMessage({ type: 'instrLoaded', name, ok: ok === 1 });
        break;
      }
      case 'midi': {
        this.mod._synful_process_midi(msg.status, msg.data1, msg.data2, msg.deltaFrames || 0);
        break;
      }
      case 'sysex': {
        const bytes = new Uint8Array(msg.buffer);
        const ptr = this.mod._malloc(bytes.length);
        this.mod.HEAPU8.set(bytes, ptr);
        this.mod._synful_process_sysex(ptr, bytes.length);
        this.mod._free(ptr);
        break;
      }
      case 'allNotesOff': {
        this.mod._synful_all_notes_off();
        break;
      }
      case 'setChannel': {
        this.mod._synful_set_current_channel(msg.chanIx);
        this.postFullState();
        break;
      }
      case 'setChannelProgram': {
        this.mod._synful_set_channel_program(msg.chanIx, msg.programIx);
        this.postFullState();
        break;
      }
      case 'setChannelMode': {
        this.mod._synful_set_channel_playing_mode(msg.chanIx, msg.modeIx);
        this.postFullState();
        break;
      }
      case 'setParam': {
        this.mod._synful_set_param(msg.paramIx, msg.value, msg.chanIx ?? -1);
        if (msg.sync) this.postFullState();
        break;
      }
      case 'setKeyswitchStart': {
        this.mod._synful_set_keyswitch_start(msg.value);
        this.postFullState();
        break;
      }
      case 'loadDefault': {
        this.mod._synful_load_default_program(msg.chanIx);
        this.postFullState();
        break;
      }
      case 'saveDefault': {
        this.mod._synful_save_default_program(msg.chanIx);
        this.postFullState();
        break;
      }
      case 'requestState': {
        this.postFullState();
        break;
      }
    }
  }

  process(_inputs, outputs) {
    const out = outputs[0];
    if (!out || out.length === 0) return true;
    const outL = out[0];
    const outR = out[1] || out[0];
    const numFrames = outL.length;

    if (!this.ready || !this.mod) {
      outL.fill(0);
      if (outR !== outL) outR.fill(0);
      return true;
    }

    this.mod._synful_render_quantum(numFrames);
    const lOff = this.outLPtr >> 2;
    const rOff = this.outRPtr >> 2;
    outL.set(this.mod.HEAPF32.subarray(lOff, lOff + numFrames));
    if (outR !== outL) {
      outR.set(this.mod.HEAPF32.subarray(rOff, rOff + numFrames));
    }

    // Periodically send MIDI LED activity (~15 Hz)
    this.ledCounter++;
    if (this.ledCounter >= 25) {
      this.ledCounter = 0;
      let mask = 0;
      for (let c = 0; c < 16; c++) {
        if (this.mod._synful_is_midi_active(c)) mask |= (1 << c);
      }
      this.port.postMessage({ type: 'leds', mask });
    }

    return true;
  }
}

registerProcessor('synful-worklet-processor', SynfulWorkletProcessor);
