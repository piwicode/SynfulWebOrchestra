import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '../..');
const INSTR_DIR = path.join(ROOT, 'SynfulOrchestra/Instruments');
const MIDI_DIR = path.join(ROOT, 'SynfulOrchestra/Examples/Midi');
const GOLDEN_DIR = path.join(ROOT, 'tests/golden');
const WASM_MODULE_PATH = path.join(ROOT, 'build/wasm-release/synful_wasm.mjs');

function parseSmf(buf) {
  const view = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  let pos = 0;
  const hdrLen = view.getUint32(4, false);
  const numTracks = view.getUint16(10, false);
  const tpq = view.getUint16(12, false);
  pos = 8 + hdrLen;

  const tempos = [{ tick: 0, uspq: 500000 }];
  const events = [];
  let order = 0;

  function readVlq(end) {
    let val = 0;
    for (let i = 0; i < 4 && pos < end; i++) {
      const b = buf[pos++];
      val = (val << 7) | (b & 0x7f);
      if ((b & 0x80) === 0) break;
    }
    return val;
  }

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

function readWavF32(wavPath) {
  const buf = fs.readFileSync(wavPath);
  const dataOffset = 44;
  const numFloats = (buf.length - dataOffset) / 4;
  const numFrames = numFloats / 2;
  const view = new DataView(buf.buffer, buf.byteOffset + dataOffset, buf.length - dataOffset);
  const left = new Float32Array(numFrames);
  const right = new Float32Array(numFrames);
  for (let i = 0; i < numFrames; i++) {
    left[i] = view.getFloat32(i * 8, true);
    right[i] = view.getFloat32(i * 8 + 4, true);
  }
  return { left, right, numFrames };
}

function loadInstrIntoWasm(mod, name) {
  const filePath = path.join(INSTR_DIR, `${name}.isr`);
  const bytes = fs.readFileSync(filePath);
  const nameLen = mod.lengthBytesUTF8(name) + 1;
  const namePtr = mod._malloc(nameLen);
  mod.stringToUTF8(name, namePtr, nameLen);
  const dataPtr = mod._malloc(bytes.length);
  mod.HEAPU8.set(bytes, dataPtr);
  const ok = mod._synful_load_instr_buffer(namePtr, dataPtr, bytes.length);
  mod._free(dataPtr);
  mod._free(namePtr);
  return ok;
}

function getProgramNames(mod) {
  const count = mod._synful_get_program_count();
  const bufPtr = mod._malloc(256);
  const names = [];
  for (let i = 0; i < count; i++) {
    mod._synful_get_program_name(i, bufPtr, 256);
    names.push(mod.UTF8ToString(bufPtr));
  }
  mod._free(bufPtr);
  return names;
}

test('WASM lazy-loads cello + clarinet and renders audible audio under real-time budget', async () => {
  const createModule = (await import(WASM_MODULE_PATH)).default;
  const mod = await createModule();

  assert.equal(mod._synful_create(48000), 1);
  assert.equal(loadInstrIntoWasm(mod, 'cello'), 1);
  assert.equal(loadInstrIntoWasm(mod, 'clarinet'), 1);
  assert.equal(mod._synful_get_loaded_instr_count(), 2);

  const progs = getProgramNames(mod);
  const celloIdx = progs.findIndex((p) => p.toLowerCase().includes('cello'));
  const clarinetIdx = progs.findIndex((p) => p.toLowerCase().includes('clarinet'));
  assert.ok(celloIdx >= 0, 'Found Cello program');
  assert.ok(clarinetIdx >= 0, 'Found Clarinet program');

  mod._synful_set_channel_program(0, celloIdx);
  mod._synful_set_channel_program(1, clarinetIdx);
  mod._synful_process_midi(0xb0, 11, 100, 0);
  mod._synful_process_midi(0x90, 48, 100, 0);
  mod._synful_process_midi(0xb1, 11, 100, 0);
  mod._synful_process_midi(0x91, 62, 100, 0);

  const outLPtr = mod._synful_get_out_l_ptr();
  const outRPtr = mod._synful_get_out_r_ptr();
  const blockSize = 128;
  const blocks = 375; // 1.0s @ 48 kHz
  let sumSq = 0;
  let peak = 0;
  let nans = 0;
  const timings = [];

  for (let b = 0; b < blocks; b++) {
    const t0 = performance.now();
    mod._synful_render_quantum(blockSize);
    timings.push(performance.now() - t0);

    const outL = mod.HEAPF32.subarray(outLPtr >> 2, (outLPtr >> 2) + blockSize);
    const outR = mod.HEAPF32.subarray(outRPtr >> 2, (outRPtr >> 2) + blockSize);
    for (let i = 0; i < blockSize; i++) {
      if (!Number.isFinite(outL[i]) || !Number.isFinite(outR[i])) {
        nans++;
      } else {
        peak = Math.max(peak, Math.abs(outL[i]), Math.abs(outR[i]));
        sumSq += outL[i] * outL[i] + outR[i] * outR[i];
      }
    }
  }

  const rms = Math.sqrt(sumSq / (2 * blocks * blockSize));
  timings.sort((a, b) => a - b);
  const avgMs = timings.reduce((a, b) => a + b, 0) / timings.length;
  const p95Ms = timings[Math.floor(timings.length * 0.95)];

  console.log(`  [WASM cello+clarinet] rms=${rms.toFixed(5)} peak=${peak.toFixed(5)} avg=${avgMs.toFixed(3)}ms p95=${p95Ms.toFixed(3)}ms (budget 2.667ms)`);
  assert.equal(nans, 0);
  assert.ok(rms > 1e-4, 'Audible output');
  assert.ok(avgMs < 2.667, `Average 128-sample block time (${avgMs.toFixed(3)}ms) must be under 2.667ms`);

  mod._synful_destroy();
});

for (const demo of [
  { name: 'Horn Demo', midi: 'Horn Demo.mid', golden: 'horn_demo_native.wav', instrs: ['flute', 'horn', 'hornb'] },
  { name: 'Beethoven Quartet', midi: 'Beethoven Quartet.mid', golden: 'beethoven_quartet_native.wav', instrs: ['flute', 'violin', 'viola', 'cello'] },
]) {
  test(`WASM matches Native Golden Master for ${demo.name}`, async () => {
    const goldenPath = path.join(GOLDEN_DIR, demo.golden);
    assert.ok(fs.existsSync(goldenPath), `Golden WAV exists: ${goldenPath}`);
    const ref = readWavF32(goldenPath);

    const createModule = (await import(WASM_MODULE_PATH)).default;
    const mod = await createModule();
    assert.equal(mod._synful_create(48000), 1);
    for (const instr of demo.instrs) {
      assert.equal(loadInstrIntoWasm(mod, instr), 1, `Loaded ${instr}`);
    }

    const events = parseSmf(fs.readFileSync(path.join(MIDI_DIR, demo.midi)));
    const blockSize = 128;
    const outLPtr = mod._synful_get_out_l_ptr();
    const outRPtr = mod._synful_get_out_r_ptr();

    let evIdx = 0;
    let sigPower = 0;
    let errPower = 0;
    let maxAbsDiff = 0;
    let nans = 0;
    const tStart = performance.now();

    for (let frame = 0; frame < ref.numFrames; frame += blockSize) {
      const n = Math.min(blockSize, ref.numFrames - frame);
      const blockEndSec = (frame + n) / 48000;
      while (evIdx < events.length && events[evIdx].timeSec < blockEndSec) {
        let delta = Math.floor(events[evIdx].timeSec * 48000 - frame);
        if (delta < 0) delta = 0;
        if (delta >= n) delta = n - 1;
        mod._synful_process_midi(events[evIdx].status, events[evIdx].d1, events[evIdx].d2, delta);
        evIdx++;
      }
      mod._synful_render_quantum(n);
      const outL = mod.HEAPF32.subarray(outLPtr >> 2, (outLPtr >> 2) + n);
      const outR = mod.HEAPF32.subarray(outRPtr >> 2, (outRPtr >> 2) + n);
      for (let i = 0; i < n; i++) {
        const wl = outL[i];
        const wr = outR[i];
        if (!Number.isFinite(wl) || !Number.isFinite(wr)) {
          nans++;
          continue;
        }
        const rl = ref.left[frame + i];
        const rr = ref.right[frame + i];
        sigPower += rl * rl + rr * rr;
        const dl = wl - rl;
        const dr = wr - rr;
        errPower += dl * dl + dr * dr;
        maxAbsDiff = Math.max(maxAbsDiff, Math.abs(dl), Math.abs(dr));
      }
    }

    const elapsedMs = performance.now() - tStart;
    const realtimeFactor = (ref.numFrames / 48000) / (elapsedMs / 1000);
    const snrDb = errPower > 0 ? 10 * Math.log10(sigPower / errPower) : Infinity;

    console.log(`  [${demo.name}] SNR=${snrDb.toFixed(2)} dB, maxAbsDiff=${maxAbsDiff.toExponential(3)}, speed=${realtimeFactor.toFixed(1)}x realtime`);
    assert.equal(nans, 0);
    assert.ok(snrDb > 60, `Expected SNR > 60 dB vs native, got ${snrDb.toFixed(2)} dB`);
    assert.ok(realtimeFactor > 3.0, `Expected >3x realtime, got ${realtimeFactor.toFixed(1)}x`);

    mod._synful_destroy();
  });
}
