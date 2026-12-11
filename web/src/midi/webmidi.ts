import type { SynfulEngine } from '../audio/engine';

export interface MidiDeviceInfo {
  id: string;
  name: string;
  manufacturer: string;
}

export type MidiStatusListener = (devices: MidiDeviceInfo[], selectedId: string, lastEvent: string) => void;

export class WebMIDIController {
  private access: MIDIAccess | null = null;
  private selectedId = 'all';
  private lastEvent = 'No MIDI input yet';
  private listeners = new Set<MidiStatusListener>();

  constructor(private engine: SynfulEngine) {}

  subscribe(fn: MidiStatusListener): () => void {
    this.listeners.add(fn);
    fn(this.getDevices(), this.selectedId, this.lastEvent);
    return () => this.listeners.delete(fn);
  }

  private emit() {
    const devs = this.getDevices();
    for (const fn of this.listeners) fn(devs, this.selectedId, this.lastEvent);
  }

  getDevices(): MidiDeviceInfo[] {
    if (!this.access) return [];
    const list: MidiDeviceInfo[] = [];
    this.access.inputs.forEach((inp) => {
      list.push({
        id: inp.id,
        name: inp.name || 'MIDI Input',
        manufacturer: inp.manufacturer || '',
      });
    });
    return list;
  }

  setSelectedDevice(id: string) {
    this.selectedId = id;
    this.bindInputs();
    this.emit();
  }

  async init(): Promise<boolean> {
    if (typeof navigator === 'undefined' || !navigator.requestMIDIAccess) {
      this.lastEvent = 'WebMIDI unavailable in this browser';
      this.emit();
      return false;
    }
    try {
      this.access = await navigator.requestMIDIAccess({ sysex: false });
      this.access.onstatechange = () => {
        this.bindInputs();
        this.emit();
      };
      this.bindInputs();
      this.lastEvent = this.getDevices().length > 0 ? 'WebMIDI connected' : 'WebMIDI ready (no devices)';
      this.emit();
      return true;
    } catch {
      this.lastEvent = 'WebMIDI permission denied';
      this.emit();
      return false;
    }
  }

  private bindInputs() {
    if (!this.access) return;
    this.access.inputs.forEach((inp) => {
      if (this.selectedId === 'all' || inp.id === this.selectedId) {
        inp.onmidimessage = (ev) => this.handleMidiMessage(ev);
      } else {
        inp.onmidimessage = null;
      }
    });
  }

  private handleMidiMessage(ev: MIDIMessageEvent) {
    const data = ev.data;
    if (!data || data.length === 0) return;
    if (data[0] === 0xf0) {
      this.engine.sendSysex(data);
      this.lastEvent = `SysEx (${data.length} bytes)`;
    } else {
      const status = data[0];
      const d1 = data[1] ?? 0;
      const d2 = data[2] ?? 0;
      this.engine.sendMidi(status, d1, d2, 0);
      const ch = (status & 0x0f) + 1;
      const type = status & 0xf0;
      if (type === 0x90 && d2 > 0) this.lastEvent = `Ch${ch} NoteOn ${d1} vel ${d2}`;
      else if (type === 0x80 || (type === 0x90 && d2 === 0)) this.lastEvent = `Ch${ch} NoteOff ${d1}`;
      else if (type === 0xb0) this.lastEvent = `Ch${ch} CC${d1}=${d2}`;
      else if (type === 0xe0) this.lastEvent = `Ch${ch} PitchBend`;
      else if (type === 0xc0) this.lastEvent = `Ch${ch} Prog ${d1}`;
    }
    this.emit();
  }
}
