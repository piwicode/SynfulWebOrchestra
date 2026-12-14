import { fetchInstrumentBuffer } from './instr-cache';
import { getIsrsForProgramAndMode, INITIAL_INSTRUMENTS, ParamIx } from './params';

export interface ProgramInfo {
  index: number;
  name: string;
  patch: number;
  bank: number;
  modes: string[];
}

export interface ChannelState {
  index: number;
  programIx: number;
  modeIx: number;
  midiActive: boolean;
}

export interface GuiFaderState {
  slotIx: number;
  mappedIx: number;
  name: string;
  value: number;
  min: number;
  max: number;
  /** MIDI CC assigned to the mapped param: -1 off, 0-127 CC, 128 channel pressure, 129 aftertouch. */
  midiCc: number;
}

export interface ParamValueState {
  value: number;
  min: number;
  max: number;
  /** Present for CC-assignable params; same encoding as GuiFaderState.midiCc. */
  midiCc?: number;
}

export interface SynfulSnapshot {
  audioStarted: boolean;
  ready: boolean;
  sampleRate: number;
  programs: ProgramInfo[];
  currentChannel: number;
  channels: ChannelState[];
  guiFaders: GuiFaderState[];
  params: Record<number, ParamValueState>;
  keyswitchStart: number;
  loadedInstrs: Set<string>;
  loadingStatus: string;
  midiLedMask: number;
}

type Listener = (snap: SynfulSnapshot) => void;

export class SynfulEngine {
  private ctx: AudioContext | null = null;
  private workletNode: AudioWorkletNode | null = null;
  private analyser: AnalyserNode | null = null;
  private timeDomainBuf = new Float32Array(256);
  /** Last CC11 (Expression) value per MIDI channel, 0..127. Read by the UI meter. */
  public readonly expression = new Uint8Array(16);
  private listeners = new Set<Listener>();
  private instrPromises = new Map<string, Promise<boolean>>();
  private instrResolvers = new Map<string, (ok: boolean) => void>();
  private readyResolve: (() => void) | null = null;

  public state: SynfulSnapshot = {
    audioStarted: false,
    ready: false,
    sampleRate: 48000,
    programs: [],
    currentChannel: 0,
    channels: Array.from({ length: 16 }, (_, i) => ({
      index: i,
      programIx: i === 0 ? 0 : -1,
      modeIx: 0,
      midiActive: false,
    })),
    guiFaders: [],
    params: {},
    keyswitchStart: 0,
    loadedInstrs: new Set<string>(),
    loadingStatus: 'Click Start Audio to initialize WASM synth',
    midiLedMask: 0,
  };

  subscribe(fn: Listener): () => void {
    this.listeners.add(fn);
    fn(this.state);
    return () => this.listeners.delete(fn);
  }

  private emit() {
    for (const fn of this.listeners) fn(this.state);
  }

  async start(): Promise<void> {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        await this.ctx.resume();
      }
      return;
    }

    this.state.loadingStatus = 'Fetching Synful WASM engine...';
    this.emit();

    const wasmRes = await fetch(new URL('wasm/synful_wasm.wasm', document.baseURI));
    if (!wasmRes.ok) throw new Error(`Failed to fetch synful_wasm.wasm (${wasmRes.status})`);
    const wasmBinary = await wasmRes.arrayBuffer();

    this.ctx = new AudioContext({ sampleRate: 48000 });
    await this.ctx.audioWorklet.addModule(new URL('worklet/synful-worklet.js', document.baseURI).href);

    const readyPromise = new Promise<void>((resolve) => {
      this.readyResolve = resolve;
    });

    this.workletNode = new AudioWorkletNode(this.ctx, 'synful-worklet-processor', {
      numberOfInputs: 0,
      numberOfOutputs: 1,
      outputChannelCount: [2],
      processorOptions: { wasmBinary },
    });

    this.analyser = this.ctx.createAnalyser();
    this.analyser.fftSize = 256;
    this.workletNode.connect(this.analyser);
    this.analyser.connect(this.ctx.destination);

    this.workletNode.port.onmessage = (ev) => this.handleWorkletMessage(ev.data);

    if (this.ctx.state === 'suspended') {
      await this.ctx.resume();
    }

    await readyPromise;

    // Auto-load initial bundle: cello + clarinet (user preference)
    await this.ensureInstruments([...INITIAL_INSTRUMENTS]);

    // Default ch 0 -> cello, ch 1 -> clarinet so user can play immediately
    const celloProg = this.findProgramByName('cello');
    const clarProg = this.findProgramByName('clarinet');
    if (celloProg >= 0) this.setChannelProgram(0, celloProg, false);
    if (clarProg >= 0) this.setChannelProgram(1, clarProg, false);
    this.setCurrentChannel(0);

    // Ensure expression is audible on default channels
    this.sendMidi(0xb0, 11, 100);
    this.sendMidi(0xb1, 11, 100);

    this.state.audioStarted = true;
    this.state.loadingStatus = `Ready (${this.state.loadedInstrs.size} instruments loaded: cello, clarinet)`;
    this.emit();
  }

  private handleWorkletMessage(msg: any) {
    if (!msg) return;
    switch (msg.type) {
      case 'ready': {
        this.state.ready = true;
        this.state.sampleRate = msg.sampleRate;
        this.state.programs = msg.programs;
        this.readyResolve?.();
        this.readyResolve = null;
        this.emit();
        break;
      }
      case 'state': {
        this.state.currentChannel = msg.currentChannel;
        this.state.channels = msg.channels;
        this.state.guiFaders = msg.guiFaders;
        this.state.params = msg.params;
        this.state.keyswitchStart = msg.keyswitchStart;
        this.emit();
        break;
      }
      case 'leds': {
        if (this.state.midiLedMask !== msg.mask) {
          this.state.midiLedMask = msg.mask;
          this.emit();
        }
        break;
      }
      case 'instrLoaded': {
        if (msg.ok) {
          this.state.loadedInstrs.add(msg.name);
        }
        const resolver = this.instrResolvers.get(msg.name);
        if (resolver) {
          resolver(msg.ok);
          this.instrResolvers.delete(msg.name);
        }
        this.emit();
        break;
      }
      case 'error': {
        this.state.loadingStatus = `WASM Error: ${msg.message}`;
        this.emit();
        break;
      }
    }
  }

  findProgramByName(name: string): number {
    const target = name.toLowerCase();
    const exact = this.state.programs.findIndex((p) => p.name.toLowerCase() === target);
    if (exact >= 0) return exact;
    return this.state.programs.findIndex((p) => p.name.toLowerCase().includes(target));
  }

  async ensureInstrument(name: string): Promise<boolean> {
    const key = name.replace(/\.isr$/i, '');
    if (this.state.loadedInstrs.has(key)) return true;
    const inflight = this.instrPromises.get(key);
    if (inflight) return inflight;

    const p = (async () => {
      try {
        this.state.loadingStatus = `Loading ${key}.isr...`;
        this.emit();
        const buf = await fetchInstrumentBuffer(key, (n, loaded, total, fromCache) => {
          const pct = total > 0 ? Math.round((loaded / total) * 100) : 100;
          this.state.loadingStatus = fromCache
            ? `Loaded ${n}.isr from cache`
            : `Downloading ${n}.isr (${pct}%)...`;
          this.emit();
        });
        // Copy buffer before transferring so IndexedDB value isn't detached
        const copy = buf.slice(0);
        const loadedPromise = new Promise<boolean>((resolve) => {
          this.instrResolvers.set(key, resolve);
        });
        this.workletNode?.port.postMessage({ type: 'loadInstr', name: key, buffer: copy }, [copy]);
        const ok = await loadedPromise;
        this.state.loadingStatus = `Ready (${this.state.loadedInstrs.size} instruments loaded)`;
        this.emit();
        return ok;
      } catch (err) {
        this.state.loadingStatus = `Error loading ${key}.isr`;
        this.emit();
        return false;
      } finally {
        this.instrPromises.delete(key);
      }
    })();

    this.instrPromises.set(key, p);
    return p;
  }

  async ensureInstruments(names: string[]): Promise<void> {
    await Promise.all(names.map((n) => this.ensureInstrument(n)));
  }

  sendMidi(status: number, data1: number, data2: number, deltaFrames = 0) {
    this.workletNode?.port.postMessage({
      type: 'midi',
      status: status & 0xff,
      data1: data1 & 0x7f,
      data2: data2 & 0x7f,
      deltaFrames,
    });
    if ((status & 0xf0) === 0xb0 && (data1 & 0x7f) === 11) {
      this.expression[status & 0x0f] = data2 & 0x7f;
    }
    // Auto lazy-load on MIDI Program Change
    if ((status & 0xf0) === 0xc0) {
      const prog = this.state.programs.find((p) => p.patch === (data1 & 0x7f));
      if (prog) {
        const isrs = getIsrsForProgramAndMode(prog.name);
        void this.ensureInstruments(isrs);
      }
    }
  }

  sendSysex(bytes: Uint8Array) {
    const copy = bytes.slice();
    this.workletNode?.port.postMessage({ type: 'sysex', buffer: copy.buffer }, [copy.buffer]);
  }

  allNotesOff() {
    this.workletNode?.port.postMessage({ type: 'allNotesOff' });
  }

  setCurrentChannel(chanIx: number) {
    this.workletNode?.port.postMessage({ type: 'setChannel', chanIx });
  }

  setChannelProgram(chanIx: number, programIx: number, lazyLoad = true) {
    this.workletNode?.port.postMessage({ type: 'setChannelProgram', chanIx, programIx });
    if (lazyLoad) {
      const prog = this.state.programs[programIx];
      if (prog) {
        void this.ensureInstruments(getIsrsForProgramAndMode(prog.name, prog.modes[0]));
      }
    }
  }

  setChannelMode(chanIx: number, modeIx: number) {
    this.workletNode?.port.postMessage({ type: 'setChannelMode', chanIx, modeIx });
    const ch = this.state.channels[chanIx];
    const prog = ch ? this.state.programs[ch.programIx] : undefined;
    if (prog) {
      void this.ensureInstruments(getIsrsForProgramAndMode(prog.name, prog.modes[modeIx]));
    }
  }

  setParam(paramIx: number, value: number, chanIx = this.state.currentChannel, sync = false) {
    this.workletNode?.port.postMessage({ type: 'setParam', paramIx, value, chanIx, sync });
    // Keep the cached snapshot in step: without sync the worklet sends no new state,
    // and any other emit (e.g. MIDI LED updates) would re-render controls from the
    // old value and snap them back.
    if (chanIx < 0 || chanIx === this.state.currentChannel) {
      const p = this.state.params[paramIx];
      if (p) p.value = p.max > p.min ? Math.min(p.max, Math.max(p.min, value)) : value;
      for (const f of this.state.guiFaders) {
        if (f.mappedIx === paramIx) f.value = value;
      }
    }
  }

  /** Assign a MIDI CC (-1 off, 0-127, 128 channel pressure, 129 aftertouch) to a param. */
  setParamMidiCc(paramIx: number, midiCc: number, chanIx = this.state.currentChannel) {
    // 4096 = PARAM_IX_MIDI_CC category offset in the Synful param index space.
    this.setParam(paramIx + 4096, midiCc, chanIx, true);
  }

  setKeyswitchStart(value: number) {
    this.workletNode?.port.postMessage({ type: 'setKeyswitchStart', value });
  }

  loadDefaultProgram(chanIx = this.state.currentChannel) {
    this.workletNode?.port.postMessage({ type: 'loadDefault', chanIx });
  }

  saveDefaultProgram(chanIx = this.state.currentChannel) {
    this.workletNode?.port.postMessage({ type: 'saveDefault', chanIx });
  }

  getRmsLevel(): number {
    if (!this.analyser) return 0;
    this.analyser.getFloatTimeDomainData(this.timeDomainBuf);
    let sum = 0;
    for (let i = 0; i < this.timeDomainBuf.length; i++) {
      const v = this.timeDomainBuf[i];
      sum += v * v;
    }
    return Math.sqrt(sum / this.timeDomainBuf.length);
  }
}

export { ParamIx };
