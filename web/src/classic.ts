import './styles/shared.css';
import './styles/classic.css';
import { SynfulEngine, ParamIx, type SynfulSnapshot } from './audio/engine';
import { WebMIDIController } from './midi/webmidi';
import { MidiFilePlayer } from './midi/midi-player';
import { mountTopBar } from './ui/shared/TopBar';
import { mountVirtualKeyboard } from './ui/shared/VirtualKeyboard';

const engine = new SynfulEngine();
const webMidi = new WebMIDIController(engine);
const midiPlayer = new MidiFilePlayer(engine);

// Expose for Playwright E2E verification
(window as any).__synfulEngine = engine;
(window as any).__synfulMidiPlayer = midiPlayer;

const topbarEl = document.getElementById('topbar')!;
mountTopBar(topbarEl, engine, webMidi, midiPlayer, { activePage: 'classic' });

const panel = document.getElementById('synful-classic-panel')!;
panel.innerHTML = `
  <section id="cl-chan-grid" class="classic-chan-grid"></section>
  <section class="classic-logo-area">
    <div class="classic-logo-top">
      <button id="cl-all-notes-off" class="classic-mini-btn" style="padding:2px 8px">All Notes Off</button>
      <span class="classic-version">WASM SIMD128 · v2.7.2</span>
    </div>
    <img src="/assets/synfulControlPanelLogo.png" alt="Synful Orchestra Logo" class="classic-logo-img" />
    <div class="classic-mode-row">
      <strong>Mode:</strong>
      <select id="cl-playing-mode"></select>
    </div>
  </section>

  <section id="cl-faders" class="classic-faders"></section>

  <section class="classic-lower-grid">
    <div class="classic-box">
      <div class="classic-box-title">Room Size</div>
      <div id="cl-room-knobs" class="knob-row"></div>
      <div class="classic-toggle-col">
        <label><input type="checkbox" id="cl-golden-ratio" /> Golden Ratio</label>
        <label><input type="checkbox" id="cl-constrain-ratio" /> Constrain Ratio</label>
      </div>
    </div>

    <div class="classic-box">
      <div class="classic-box-title">Listener · Player · Absorb</div>
      <div id="cl-loc-knobs" class="knob-row"></div>
      <div class="classic-loc-btns" id="cl-loc-modes">
        <button class="classic-mini-btn" data-loc="0">MIDI Pan</button>
        <button class="classic-mini-btn" data-loc="1">Direct</button>
        <button class="classic-mini-btn" data-loc="2">2 Walls</button>
        <button class="classic-mini-btn" data-loc="3">4 Walls</button>
      </div>
    </div>

    <div class="classic-box">
      <div class="classic-box-title">Section Controls</div>
      <div id="cl-sec-knobs-1" class="knob-row"></div>
      <div id="cl-sec-knobs-2" class="knob-row"></div>
    </div>
  </section>

  <section class="classic-toolbar">
    <label><input type="checkbox" id="cl-delay-expr" /> Delay for Expr</label>
    <label><input type="checkbox" id="cl-pitch-wheel" /> Synful Pitch</label>
    <div style="display:flex;gap:4px">
      <button id="cl-load-def" class="classic-mini-btn" style="padding:3px 8px">Load Default</button>
      <button id="cl-save-def" class="classic-mini-btn" style="padding:3px 8px">Save Default</button>
    </div>
  </section>

  <section id="cl-keyboard" class="classic-kbd-wrap"></section>
`;

mountVirtualKeyboard(document.getElementById('cl-keyboard')!, engine, 48, 84);

// Build 16-channel grid
const chanGridEl = document.getElementById('cl-chan-grid')!;
const chanCells: HTMLElement[] = [];
const chanSelects: HTMLSelectElement[] = [];
const chanLeds: HTMLElement[] = [];

for (let c = 0; c < 16; c++) {
  const cell = document.createElement('div');
  cell.className = 'chan-cell';
  cell.dataset.chan = String(c);
  cell.innerHTML = `
    <div class="chan-cell-top">
      <span class="chan-led"></span>
      <span>Ch ${c + 1}</span>
    </div>
    <select class="chan-prog-select" aria-label="Channel ${c + 1} Program"></select>
  `;
  const sel = cell.querySelector('select') as HTMLSelectElement;
  const led = cell.querySelector('.chan-led') as HTMLElement;

  cell.addEventListener('click', (e) => {
    if (e.target === sel) return;
    engine.setCurrentChannel(c);
  });
  sel.addEventListener('change', () => {
    const pIx = Number(sel.value);
    if (pIx >= 0) {
      engine.setCurrentChannel(c);
      engine.setChannelProgram(c, pIx, true);
    }
  });

  chanGridEl.appendChild(cell);
  chanCells.push(cell);
  chanSelects.push(sel);
  chanLeds.push(led);
}

const modeSelect = document.getElementById('cl-playing-mode') as HTMLSelectElement;
modeSelect.addEventListener('change', () => {
  engine.setChannelMode(engine.state.currentChannel, Number(modeSelect.value));
});

// Build 12 fader rows: 1..5 left, Expression + 6..10 right, Tune Orchestra bottom-left
const faderBankEl = document.getElementById('cl-faders')!;
interface FaderRef {
  row: HTMLDivElement;
  label: HTMLSpanElement;
  input: HTMLInputElement;
  val: HTMLSpanElement;
  paramIx: number;
}
const faderRefs: FaderRef[] = [];

function createFaderRow(defaultLabel: string, fixedParamIx = -1): FaderRef {
  const row = document.createElement('div');
  row.className = 'classic-fader-row';
  row.innerHTML = `
    <span class="classic-fader-label">${defaultLabel}</span>
    <input type="range" class="classic-fader-slider" min="0" max="1" step="0.01" value="0.5" />
    <span class="classic-fader-val">0.00</span>
  `;
  const ref: FaderRef = {
    row,
    label: row.querySelector('.classic-fader-label') as HTMLSpanElement,
    input: row.querySelector('input') as HTMLInputElement,
    val: row.querySelector('.classic-fader-val') as HTMLSpanElement,
    paramIx: fixedParamIx,
  };
  ref.input.addEventListener('input', () => {
    const v = Number(ref.input.value);
    ref.val.textContent = v.toFixed(2);
    if (ref.paramIx >= 0) {
      engine.setParam(ref.paramIx, v, engine.state.currentChannel);
    }
  });
  faderBankEl.appendChild(row);
  return ref;
}

// Grid order: [Mapped1, Expression, Mapped2, Mapped6, Mapped3, Mapped7, Mapped4, Mapped8, Mapped5, Mapped9, TuneOrch, Mapped10]
const faderSlotOrder: Array<{ kind: 'mapped' | 'fixed'; idx: number; label: string }> = [
  { kind: 'mapped', idx: 0, label: 'Mapped 1' },
  { kind: 'fixed', idx: ParamIx.EXPRESSION, label: 'Expression' },
  { kind: 'mapped', idx: 1, label: 'Mapped 2' },
  { kind: 'mapped', idx: 5, label: 'Mapped 6' },
  { kind: 'mapped', idx: 2, label: 'Mapped 3' },
  { kind: 'mapped', idx: 6, label: 'Mapped 7' },
  { kind: 'mapped', idx: 3, label: 'Mapped 4' },
  { kind: 'mapped', idx: 7, label: 'Mapped 8' },
  { kind: 'mapped', idx: 4, label: 'Mapped 5' },
  { kind: 'mapped', idx: 8, label: 'Mapped 9' },
  { kind: 'fixed', idx: ParamIx.TUNE_ORCHESTRA, label: 'Tune Orchestra' },
  { kind: 'mapped', idx: 9, label: 'Mapped 10' },
];

for (const slot of faderSlotOrder) {
  faderRefs.push(createFaderRow(slot.label, slot.kind === 'fixed' ? slot.idx : -1));
}

// Helper for small knobs
interface KnobRef {
  paramIx: number;
  input: HTMLInputElement;
  num: HTMLSpanElement;
}
const knobRefs: KnobRef[] = [];

function addKnobs(containerId: string, defs: Array<{ label: string; paramIx: number }>) {
  const el = document.getElementById(containerId)!;
  for (const d of defs) {
    const cell = document.createElement('div');
    cell.className = 'knob-cell';
    cell.innerHTML = `
      <span class="knob-lbl">${d.label}</span>
      <input type="range" class="knob-input" min="0" max="1" step="0.01" value="0.5" aria-label="${d.label}" />
      <span class="knob-num">0</span>
    `;
    const input = cell.querySelector('input') as HTMLInputElement;
    const num = cell.querySelector('.knob-num') as HTMLSpanElement;
    input.addEventListener('input', () => {
      const v = Number(input.value);
      num.textContent = v.toFixed(1);
      engine.setParam(d.paramIx, v, engine.state.currentChannel);
    });
    el.appendChild(cell);
    knobRefs.push({ paramIx: d.paramIx, input, num });
  }
}

addKnobs('cl-room-knobs', [
  { label: 'W', paramIx: ParamIx.ROOM_SIZE_W },
  { label: 'L', paramIx: ParamIx.ROOM_SIZE_L },
  { label: 'H', paramIx: ParamIx.ROOM_SIZE_H },
]);

addKnobs('cl-loc-knobs', [
  { label: 'Lst X', paramIx: ParamIx.LISTENER_LOC_X },
  { label: 'Lst Y', paramIx: ParamIx.LISTENER_LOC_Y },
  { label: 'Ply X', paramIx: ParamIx.PLAYER_LOC_X },
  { label: 'Ply Y', paramIx: ParamIx.PLAYER_LOC_Y },
  { label: 'Absorb', paramIx: ParamIx.ABSORB },
]);

addKnobs('cl-sec-knobs-1', [
  { label: 'Plyrs', paramIx: ParamIx.NUM_PLAYERS },
  { label: 'X Spr', paramIx: ParamIx.X_SPREAD },
  { label: 'Y Spr', paramIx: ParamIx.Y_SPREAD },
  { label: 'Time', paramIx: ParamIx.TIME_SPREAD },
]);

addKnobs('cl-sec-knobs-2', [
  { label: 'Detun', paramIx: ParamIx.DETUNE },
  { label: 'Vel', paramIx: ParamIx.VEL_SPREAD },
  { label: 'HT', paramIx: ParamIx.HT_SPREAD },
  { label: 'Mod', paramIx: ParamIx.MOD_SPREAD },
]);

// Toggles & buttons
const chkGolden = document.getElementById('cl-golden-ratio') as HTMLInputElement;
const chkConstrain = document.getElementById('cl-constrain-ratio') as HTMLInputElement;
const chkDelayExpr = document.getElementById('cl-delay-expr') as HTMLInputElement;
const chkPitchWheel = document.getElementById('cl-pitch-wheel') as HTMLInputElement;
const locBtns = Array.from(document.querySelectorAll('#cl-loc-modes button')) as HTMLButtonElement[];

chkGolden.addEventListener('change', () => engine.setParam(ParamIx.GOLDEN_RATIO, chkGolden.checked ? 1 : 0, -1, true));
chkConstrain.addEventListener('change', () => engine.setParam(ParamIx.CONSTRAIN_RATIO, chkConstrain.checked ? 1 : 0, -1, true));
chkDelayExpr.addEventListener('change', () => engine.setParam(ParamIx.DELAY_FOR_EXPRESSION_ENABLED, chkDelayExpr.checked ? 1 : 0, engine.state.currentChannel, true));
chkPitchWheel.addEventListener('change', () => engine.setParam(ParamIx.SYNFUL_PITCH_WHEEL_ENABLED, chkPitchWheel.checked ? 1 : 0, engine.state.currentChannel, true));

for (const btn of locBtns) {
  btn.addEventListener('click', () => {
    engine.setParam(ParamIx.LOCALIZATION_MODE, Number(btn.dataset.loc), engine.state.currentChannel, true);
  });
}

document.getElementById('cl-all-notes-off')!.addEventListener('click', () => engine.allNotesOff());
document.getElementById('cl-load-def')!.addEventListener('click', () => engine.loadDefaultProgram());
document.getElementById('cl-save-def')!.addEventListener('click', () => engine.saveDefaultProgram());

let programsPopulated = false;

function render(snap: SynfulSnapshot) {
  if (!programsPopulated && snap.programs.length > 0) {
    programsPopulated = true;
    const optsHtml =
      '<option value="-1">—</option>' +
      snap.programs.map((p) => `<option value="${p.index}">${p.name}</option>`).join('');
    for (const sel of chanSelects) sel.innerHTML = optsHtml;
  }

  for (let c = 0; c < 16; c++) {
    const ch = snap.channels[c];
    chanCells[c].classList.toggle('selected', c === snap.currentChannel);
    if (programsPopulated && ch) {
      chanSelects[c].value = String(ch.programIx);
    }
    const ledOn = Boolean(snap.midiLedMask & (1 << c));
    chanLeds[c].classList.toggle('on', ledOn);
  }

  // Playing modes for selected channel
  const curCh = snap.channels[snap.currentChannel];
  const curProg = curCh && curCh.programIx >= 0 ? snap.programs[curCh.programIx] : undefined;
  if (curProg) {
    const modeHtml = curProg.modes.map((m, i) => `<option value="${i}">${m}</option>`).join('');
    if (modeSelect.innerHTML !== modeHtml) modeSelect.innerHTML = modeHtml;
    modeSelect.value = String(curCh.modeIx);
  } else {
    modeSelect.innerHTML = '<option value="0">—</option>';
  }

  // Update faders
  faderSlotOrder.forEach((slot, i) => {
    const ref = faderRefs[i];
    if (slot.kind === 'fixed') {
      const p = snap.params[slot.idx];
      if (p) {
        ref.row.classList.remove('disabled');
        ref.input.min = String(p.min);
        ref.input.max = String(p.max);
        ref.input.step = String((p.max - p.min) / 200 || 0.01);
        ref.input.value = String(p.value);
        ref.val.textContent = p.value.toFixed(2);
      }
    } else {
      const gf = snap.guiFaders[slot.idx];
      if (gf && gf.mappedIx >= 0 && gf.name) {
        ref.paramIx = gf.mappedIx;
        ref.row.classList.remove('disabled');
        ref.label.textContent = gf.name;
        ref.input.min = String(gf.min);
        ref.input.max = String(gf.max);
        ref.input.step = String((gf.max - gf.min) / 200 || 0.01);
        ref.input.value = String(gf.value);
        ref.val.textContent = gf.value.toFixed(2);
      } else {
        ref.paramIx = -1;
        ref.row.classList.add('disabled');
        ref.label.textContent = '—';
        ref.val.textContent = '';
      }
    }
  });

  // Update knobs
  for (const k of knobRefs) {
    const p = snap.params[k.paramIx];
    if (p) {
      k.input.min = String(p.min);
      k.input.max = String(p.max);
      k.input.step = String((p.max - p.min) / 100 || 0.1);
      k.input.value = String(p.value);
      k.num.textContent = p.value.toFixed(1);
    }
  }

  const locVal = Math.round(snap.params[ParamIx.LOCALIZATION_MODE]?.value ?? 0);
  for (const btn of locBtns) {
    btn.classList.toggle('active', Number(btn.dataset.loc) === locVal);
  }

  chkGolden.checked = (snap.params[ParamIx.GOLDEN_RATIO]?.value ?? 0) > 0.5;
  chkConstrain.checked = (snap.params[ParamIx.CONSTRAIN_RATIO]?.value ?? 0) > 0.5;
  chkDelayExpr.checked = (snap.params[ParamIx.DELAY_FOR_EXPRESSION_ENABLED]?.value ?? 0) > 0.5;
  chkPitchWheel.checked = (snap.params[ParamIx.SYNFUL_PITCH_WHEEL_ENABLED]?.value ?? 0) > 0.5;
}

engine.subscribe(render);
