import type { SynfulEngine } from '../audio/engine';
import type { DemoMidiInfo } from '../audio/params';

export interface ParsedMidiEvent {
  tick: number;
  timeSec: number;
  status: number;
  d1: number;
  d2: number;
  order: number;
}

export function parseSmfBuffer(buf: Uint8Array): ParsedMidiEvent[] {
  const view = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  const hdrLen = view.getUint32(4, false);
  const numTracks = view.getUint16(10, false);
  const tpq = view.getUint16(12, false);
  let pos = 8 + hdrLen;

  const tempos: Array<{ tick: number; uspq: number }> = [{ tick: 0, uspq: 500000 }];
  const events: ParsedMidiEvent[] = [];
  let order = 0;

  const readVlq = (end: number) => {
    let val = 0;
    for (let i = 0; i < 4 && pos < end; i++) {
      const b = buf[pos++];
      val = (val << 7) | (b & 0x7f);
      if ((b & 0x80) === 0) break;
    }
    return val;
  };

  for (let tr = 0; tr < numTracks && pos + 8 <= buf.length; tr++) {
    const trkLen = view.getUint32(pos + 4, false);
    pos += 8;
    const end = Math.min(buf.length, pos + trkLen);
    let tick = 0;
    let runningStatus = 0;
    while (pos < end) {
      tick += readVlq(end);
      if (pos >= end) break;
      let status = buf[pos];
      if (status < 0x80) {
        status = runningStatus;
      } else {
        pos++;
        if (status < 0xf0) runningStatus = status;
      }
      if (status === 0xff) {
        if (pos >= end) break;
        const metaType = buf[pos++];
        const len = readVlq(end);
        if (metaType === 0x51 && len === 3 && pos + 3 <= end) {
          const uspq = (buf[pos] << 16) | (buf[pos + 1] << 8) | buf[pos + 2];
          tempos.push({ tick, uspq });
        }
        pos = Math.min(end, pos + len);
      } else if (status === 0xf0 || status === 0xf7) {
        const len = readVlq(end);
        pos = Math.min(end, pos + len);
      } else {
        const hi = status & 0xf0;
        const d1 = pos < end ? buf[pos++] : 0;
        const d2 = hi !== 0xc0 && hi !== 0xd0 && pos < end ? buf[pos++] : 0;
        events.push({ tick, timeSec: 0, status, d1, d2, order: order++ });
      }
    }
    pos = end;
  }

  tempos.sort((a, b) => a.tick - b.tick);
  events.sort((a, b) => (a.tick !== b.tick ? a.tick - b.tick : a.order - b.order));

  let ti = 0;
  let lastTick = 0;
  let curSec = 0;
  let curUspq = 500000;
  for (const ev of events) {
    while (ti + 1 < tempos.length && tempos[ti + 1].tick <= ev.tick) {
      ti++;
      curSec += ((tempos[ti].tick - lastTick) / tpq) * (curUspq * 1e-6);
      lastTick = tempos[ti].tick;
      curUspq = tempos[ti].uspq;
    }
    ev.timeSec = curSec + ((ev.tick - lastTick) / tpq) * (curUspq * 1e-6);
  }
  return events;
}

export class MidiFilePlayer {
  private events: ParsedMidiEvent[] = [];
  private evIdx = 0;
  private startPerfMs = 0;
  private timer: number | null = null;
  public playing = false;
  public currentDemoId = '';
  private onStateChange?: (playing: boolean, progressSec: number, durationSec: number) => void;

  constructor(private engine: SynfulEngine) {}

  setListener(fn: (playing: boolean, progressSec: number, durationSec: number) => void) {
    this.onStateChange = fn;
  }

  async playDemo(demo: DemoMidiInfo): Promise<void> {
    this.stop();
    await this.engine.start();
    await this.engine.ensureInstruments(demo.requiredIsrs);

    for (const [chStr, progName] of Object.entries(demo.defaultChannelPrograms)) {
      const pIx = this.engine.findProgramByName(progName);
      if (pIx >= 0) {
        this.engine.setChannelProgram(Number(chStr), pIx, false);
      }
    }

    const res = await fetch(demo.url);
    if (!res.ok) throw new Error(`Failed to fetch ${demo.url}`);
    const bytes = new Uint8Array(await res.arrayBuffer());
    this.events = parseSmfBuffer(bytes);
    this.currentDemoId = demo.id;
    this.startPlayback();
  }

  async playBuffer(buf: Uint8Array, label = 'custom'): Promise<void> {
    this.stop();
    await this.engine.start();
    this.events = parseSmfBuffer(buf);
    this.currentDemoId = label;
    this.startPlayback();
  }

  private startPlayback() {
    // Trim long leading silence (> 0.25s) before the first NoteOn while keeping setup CCs/Program Changes at t=0
    const firstNote = this.events.find((e) => (e.status & 0xf0) === 0x90 && e.d2 > 0);
    if (firstNote && firstNote.timeSec > 0.25) {
      const shift = firstNote.timeSec - 0.1;
      for (const ev of this.events) {
        ev.timeSec = Math.max(0, ev.timeSec - shift);
      }
    }

    this.evIdx = 0;
    this.playing = true;
    this.startPerfMs = performance.now();
    const duration = this.events.length ? this.events[this.events.length - 1].timeSec : 0;

    this.timer = window.setInterval(() => {
      if (!this.playing) return;
      const elapsedSec = (performance.now() - this.startPerfMs) / 1000;
      while (this.evIdx < this.events.length && this.events[this.evIdx].timeSec <= elapsedSec) {
        const ev = this.events[this.evIdx++];
        this.engine.sendMidi(ev.status, ev.d1, ev.d2, 0);
      }
      this.onStateChange?.(true, elapsedSec, duration);
      if (this.evIdx >= this.events.length) {
        this.stop();
      }
    }, 10);
  }

  stop() {
    if (this.timer !== null) {
      clearInterval(this.timer);
      this.timer = null;
    }
    if (this.playing) {
      this.playing = false;
      this.engine.allNotesOff();
    }
    const duration = this.events.length ? this.events[this.events.length - 1].timeSec : 0;
    this.onStateChange?.(false, 0, duration);
  }
}
