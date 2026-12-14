import './styles/shared.css';
import './styles/classic.css';
import { SynfulEngine, ParamIx, type SynfulSnapshot } from './audio/engine';
import { WebMIDIController } from './midi/webmidi';
import { MidiFilePlayer } from './midi/midi-player';
import { mountTopBar } from './ui/shared/TopBar';
import { mountVirtualKeyboard } from './ui/shared/VirtualKeyboard';
import { createRotaryKnob, type RotaryKnobHandle } from './ui/classic/RotaryKnob';

const engine = new SynfulEngine();
const webMidi = new WebMIDIController(engine);
const midiPlayer = new MidiFilePlayer(engine);

(window as any).__synfulEngine = engine;
(window as any).__synfulMidiPlayer = midiPlayer;

const topbarEl = document.getElementById('topbar')!;
mountTopBar(topbarEl, engine, webMidi, midiPlayer, { activePage: 'classic' });

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
function midiToNoteName(n: number): string {
  const oct = Math.floor(n / 12) - 1;
  return `${NOTE_NAMES[n % 12]}${oct}`;
}

const keyswitchOpts = Array.from({ length: 85 }, (_, i) => i)
  .map((n) => `<option value="${n}">KS: ${midiToNoteName(n)}</option>`)
  .join('');

const panel = document.getElementById('synful-classic-panel')!;
panel.innerHTML = `
  <section id="cl-chan-grid" class="classic-chan-grid"></section>

  <section class="classic-logo-area">
    <div class="classic-logo-top">
      <button id="cl-all-notes-off" class="classic-mini-btn" style="padding:2px 8px">All Notes Off</button>
      <label style="font-size:9px;display:inline-flex;align-items:center;gap:3px;cursor:pointer">
        <input type="checkbox" id="cl-block-pc" style="accent-color:#d2a600;margin:0" /> Block PC
      </label>
      <button id="cl-help-btn" class="classic-mini-btn" style="padding:2px 7px">Help</button>
    </div>
    <img src="assets/synfulControlPanelLogo.png" alt="Synful Orchestra Logo" class="classic-logo-img" />
    <div class="classic-logo-mid">
      <span class="classic-version">v2.7.2 · WASM SIMD128</span>
      <label style="font-size:9px;display:inline-flex;align-items:center;gap:3px;cursor:pointer">
        <input type="checkbox" id="cl-tooltips" checked style="accent-color:#d2a600;margin:0" /> Tips
      </label>
    </div>
    <div class="classic-mode-row">
      <span>Mode:</span>
      <select id="cl-playing-mode" aria-label="Playing Mode"></select>
    </div>
  </section>

  <section id="cl-faders" class="classic-faders"></section>

  <section class="classic-lower-grid">
    <div class="classic-box room-box">
      <div class="classic-box-title">Room Size</div>
      <div id="cl-room-knobs" class="knob-row"></div>
      <div class="classic-toggle-col">
        <label><input type="checkbox" id="cl-golden-ratio" /> Golden Ratio</label>
        <label><input type="checkbox" id="cl-constrain-ratio" /> Constrain Ratio</label>
      </div>
    </div>

    <div class="classic-box listener-box">
      <div class="classic-box-title">Listener Loc</div>
      <div id="cl-listener-knobs" class="knob-row"></div>
    </div>

    <div class="classic-box player-box">
      <div class="classic-box-title">Player Loc</div>
      <div id="cl-player-knobs" class="knob-row"></div>
    </div>

    <div class="classic-box absorb-box">
      <div class="classic-box-title">Absorb</div>
      <div id="cl-absorb-knobs" class="knob-row"></div>
    </div>

    <div class="classic-box loc-bar-box">
      <div class="classic-loc-btns" id="cl-loc-modes">
        <button class="classic-mini-btn" data-loc="0">MIDI Pan</button>
        <button class="classic-mini-btn" data-loc="1">Direct</button>
        <button class="classic-mini-btn" data-loc="2">2 Walls</button>
        <button class="classic-mini-btn" data-loc="3">4 Walls</button>
      </div>
    </div>

    <div class="classic-box section-box">
      <div class="classic-box-title">Section Controls</div>
      <div id="cl-sec-knobs-1" class="knob-row"></div>
      <div id="cl-sec-knobs-2" class="knob-row"></div>
    </div>
  </section>

  <section class="classic-toolbar">
    <div class="classic-tb-grp">
      <label title="Apply keyswitch start to all channels"><input type="checkbox" id="cl-ks-all" />All</label>
      <select id="cl-ks-start" class="classic-tb-select" aria-label="Keyswitch Start">${keyswitchOpts}</select>
    </div>
    <div class="classic-tb-grp">
      <label title="Apply Delay for Expression to all channels"><input type="checkbox" id="cl-delay-all" />All</label>
      <label><input type="checkbox" id="cl-delay-expr" />Delay Expr</label>
    </div>
    <label><input type="checkbox" id="cl-pitch-wheel" />Synful Pitch</label>
    <label><input type="checkbox" id="cl-midi-cc-all" />CC All</label>
    <div class="classic-tb-grp">
      <button id="cl-load-def" class="classic-mini-btn">Load Default</button>
      <button id="cl-save-def" class="classic-mini-btn">Save Default</button>
    </div>
  </section>

  <section id="cl-keyboard" class="classic-kbd-wrap"></section>
`;

mountVirtualKeyboard(document.getElementById('cl-keyboard')!, engine, 48, 84);

// Build 16-channel 4x4 grid matching SynfulChanGridBox
const chanGridEl = document.getElementById('cl-chan-grid')!;
const chanCells: HTMLElement[] = [];
const chanSelects: HTMLSelectElement[] = [];
const chanModeSubs: HTMLElement[] = [];
const chanLeds: HTMLElement[] = [];

for (let c = 0; c < 16; c++) {
  const cell = document.createElement('div');
  cell.className = 'chan-cell';
  cell.dataset.chan = String(c);
  cell.innerHTML = `
    <div class="chan-cell-top">
      <span class="chan-num">${c + 1}</span>
      <select class="chan-prog-select" aria-label="Channel ${c + 1} Program"></select>
    </div>
    <div class="chan-cell-bot">
      <span class="chan-mode-sub"></span>
      <span class="chan-led"></span>
    </div>
  `;
  const sel = cell.querySelector('select') as HTMLSelectElement;
  const sub = cell.querySelector('.chan-mode-sub') as HTMLElement;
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
  chanModeSubs.push(sub);
  chanLeds.push(led);
}

const modeSelect = document.getElementById('cl-playing-mode') as HTMLSelectElement;
modeSelect.addEventListener('change', () => {
  engine.setChannelMode(engine.state.currentChannel, Number(modeSelect.value));
});

// Build 12 SynfulFader rows (gold thumb #d2a600, dark track #2c2c2c, left #c1c1c1 value box)
const faderBankEl = document.getElementById('cl-faders')!;
interface FaderRef {
  row: HTMLDivElement;
  label: HTMLSpanElement;
  input: HTMLInputElement;
  val: HTMLSpanElement;
  ccSelect: HTMLSelectElement | null;
  paramIx: number;
}

// MIDI CC assignment menu: -1 off, 0-127 CC, 128 channel pressure, 129 aftertouch.
// Named entries follow the original Synful CC menu (MidiMenu.cpp).
const CC_NAMES: Record<number, string> = {
  1: 'mod wheel', 2: 'breath', 4: 'foot', 5: 'port time', 7: 'volume', 8: 'balance',
  11: 'expression', 65: 'portamento', 66: 'sostenuto', 67: 'soft pedal', 68: 'legato',
  71: 'timbre', 72: 'release time', 73: 'attack time', 74: 'brightness',
  102: 'pitch wheel range', 103: 'harmonic tilt', 104: 'release trim', 105: 'susnoise trim',
  106: 'gain', 107: 'transient trim', 108: 'harmonic parity', 109: 'tune instrument',
  110: 'tune orchestra', 111: 'release noise level',
};
const CC_OPTIONS_HTML = [
  '<option value="-1">OFF</option>',
  // "CCnn" first, so the narrow closed menu still shows the number when the name is clipped.
  ...Array.from({ length: 128 }, (_, cc) =>
    `<option value="${cc}">CC${cc}${CC_NAMES[cc] ? ` ${CC_NAMES[cc]}` : ''}</option>`),
  '<option value="128">CHPR channel pressure</option>',
  '<option value="129">AFT aftertouch</option>',
].join('');

function ccTooltip(cc: number): string {
  if (cc < 0) return 'MIDI CC: off';
  if (cc === 128) return 'MIDI: channel pressure';
  if (cc === 129) return 'MIDI: aftertouch';
  return `MIDI CC${cc}${CC_NAMES[cc] ? ` (${CC_NAMES[cc]})` : ''}`;
}

function ccShortLabel(cc: number): string {
  if (cc < 0) return 'OFF';
  if (cc === 128) return 'CHPR';
  if (cc === 129) return 'AFT';
  return `CC${cc}`;
}

// The select is an invisible overlay; the badge underneath shows only the short label,
// while the opened list shows the full "CCnn name" entries.
function updateCcBadge(sel: HTMLSelectElement) {
  const cc = Number(sel.value);
  const badge = sel.previousElementSibling as HTMLSpanElement;
  badge.textContent = ccShortLabel(cc);
  sel.parentElement!.title = ccTooltip(cc);
}

function showMidiCc(sel: HTMLSelectElement, cc: number | undefined) {
  if (document.activeElement !== sel) sel.value = String(cc ?? -1);
  updateCcBadge(sel);
}
const faderRefs: FaderRef[] = [];

function createFaderRow(defaultLabel: string, ccText: string | null, fixedParamIx = -1): FaderRef {
  const row = document.createElement('div');
  row.className = 'classic-fader-row';
  // ccText null → assignable MIDI CC menu; otherwise a static badge (e.g. Tune Orchestra).
  const ccHtml = ccText === null
    ? `<span class="classic-fader-cc cc-menu"><span class="cc-menu-label">OFF</span><select aria-label="${defaultLabel} MIDI CC">${CC_OPTIONS_HTML}</select></span>`
    : `<span class="classic-fader-cc">${ccText}</span>`;
  row.innerHTML = `
    <span class="classic-fader-val">0.00</span>
    <input type="range" class="classic-fader-slider" min="0" max="1" step="0.01" value="0.5" aria-label="${defaultLabel}" />
    ${ccHtml}
    <span class="classic-fader-label">${defaultLabel}</span>
  `;
  const ref: FaderRef = {
    row,
    val: row.querySelector('.classic-fader-val') as HTMLSpanElement,
    input: row.querySelector('input') as HTMLInputElement,
    ccSelect: row.querySelector('.cc-menu select') as HTMLSelectElement | null,
    label: row.querySelector('.classic-fader-label') as HTMLSpanElement,
    paramIx: fixedParamIx,
  };
  ref.ccSelect?.addEventListener('change', () => {
    if (ref.paramIx >= 0) {
      const cc = Number(ref.ccSelect!.value);
      engine.setParamMidiCc(ref.paramIx, cc);
      updateCcBadge(ref.ccSelect!);
    }
  });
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

const faderSlotOrder: Array<{ kind: 'mapped' | 'fixed'; idx: number; label: string; cc: string | null }> = [
  { kind: 'mapped', idx: 0, label: 'Mapped 1', cc: null },
  { kind: 'fixed', idx: ParamIx.EXPRESSION, label: 'Expression', cc: null },
  { kind: 'mapped', idx: 1, label: 'Mapped 2', cc: null },
  { kind: 'mapped', idx: 5, label: 'Mapped 6', cc: null },
  { kind: 'mapped', idx: 2, label: 'Mapped 3', cc: null },
  { kind: 'mapped', idx: 6, label: 'Mapped 7', cc: null },
  { kind: 'mapped', idx: 3, label: 'Mapped 4', cc: null },
  { kind: 'mapped', idx: 7, label: 'Mapped 8', cc: null },
  { kind: 'mapped', idx: 4, label: 'Mapped 5', cc: null },
  { kind: 'mapped', idx: 8, label: 'Mapped 9', cc: null },
  { kind: 'fixed', idx: ParamIx.TUNE_ORCHESTRA, label: 'Tune Orchestra', cc: '440' },
  { kind: 'mapped', idx: 9, label: 'Mapped 10', cc: null },
];

for (const slot of faderSlotOrder) {
  faderRefs.push(createFaderRow(slot.label, slot.cc, slot.kind === 'fixed' ? slot.idx : -1));
}

// Mount all 14 authentic SVG Rotary Knobs
interface KnobBinding {
  paramIx: number;
  knob: RotaryKnobHandle;
}
const knobBindings: KnobBinding[] = [];

function mountKnobs(containerId: string, defs: Array<{ label: string; tip: string; paramIx: number }>) {
  const el = document.getElementById(containerId)!;
  for (const d of defs) {
    const knob = createRotaryKnob(d.label, d.tip, (v) => {
      engine.setParam(d.paramIx, v, engine.state.currentChannel);
    });
    el.appendChild(knob.el);
    knobBindings.push({ paramIx: d.paramIx, knob });
  }
}

mountKnobs('cl-room-knobs', [
  { label: 'W', tip: 'Room Width (meters)', paramIx: ParamIx.ROOM_SIZE_W },
  { label: 'L', tip: 'Room Length (meters)', paramIx: ParamIx.ROOM_SIZE_L },
  { label: 'H', tip: 'Room Height (meters)', paramIx: ParamIx.ROOM_SIZE_H },
]);

mountKnobs('cl-listener-knobs', [
  { label: 'X', tip: 'Listener X Position', paramIx: ParamIx.LISTENER_LOC_X },
  { label: 'Y', tip: 'Listener Y Position', paramIx: ParamIx.LISTENER_LOC_Y },
]);

mountKnobs('cl-player-knobs', [
  { label: 'X', tip: 'Player X Position', paramIx: ParamIx.PLAYER_LOC_X },
  { label: 'Y', tip: 'Player Y Position', paramIx: ParamIx.PLAYER_LOC_Y },
]);

mountKnobs('cl-absorb-knobs', [
  { label: 'dB', tip: 'Room Wall Absorption', paramIx: ParamIx.ABSORB },
]);

mountKnobs('cl-sec-knobs-1', [
  { label: 'Plyrs', tip: 'Number of Section Players', paramIx: ParamIx.NUM_PLAYERS },
  { label: 'X Spr', tip: 'Section X Spread', paramIx: ParamIx.X_SPREAD },
  { label: 'Y Spr', tip: 'Section Y Spread', paramIx: ParamIx.Y_SPREAD },
  { label: 'Time', tip: 'Section Timing Spread', paramIx: ParamIx.TIME_SPREAD },
]);

mountKnobs('cl-sec-knobs-2', [
  { label: 'Detun', tip: 'Section Detune', paramIx: ParamIx.DETUNE },
  { label: 'Vel', tip: 'Section Velocity Spread', paramIx: ParamIx.VEL_SPREAD },
  { label: 'HT', tip: 'Section Harmonics Tilt Spread', paramIx: ParamIx.HT_SPREAD },
  { label: 'Mod', tip: 'Section Modulation Spread', paramIx: ParamIx.MOD_SPREAD },
]);

// Toggles & Toolbar controls
const chkGolden = document.getElementById('cl-golden-ratio') as HTMLInputElement;
const chkConstrain = document.getElementById('cl-constrain-ratio') as HTMLInputElement;
const chkDelayExpr = document.getElementById('cl-delay-expr') as HTMLInputElement;
const chkDelayAll = document.getElementById('cl-delay-all') as HTMLInputElement;
const chkKsAll = document.getElementById('cl-ks-all') as HTMLInputElement;
const selKsStart = document.getElementById('cl-ks-start') as HTMLSelectElement;
const chkPitchWheel = document.getElementById('cl-pitch-wheel') as HTMLInputElement;
const chkMidiCcAll = document.getElementById('cl-midi-cc-all') as HTMLInputElement;
const locBtns = Array.from(document.querySelectorAll('#cl-loc-modes button')) as HTMLButtonElement[];

chkGolden.addEventListener('change', () => engine.setParam(ParamIx.GOLDEN_RATIO, chkGolden.checked ? 1 : 0, -1, true));
chkConstrain.addEventListener('change', () => engine.setParam(ParamIx.CONSTRAIN_RATIO, chkConstrain.checked ? 1 : 0, -1, true));
chkDelayExpr.addEventListener('change', () => engine.setParam(ParamIx.DELAY_FOR_EXPRESSION_ENABLED, chkDelayExpr.checked ? 1 : 0, engine.state.currentChannel, true));
chkDelayAll.addEventListener('change', () => engine.setParam(ParamIx.DELAY_FOR_EXPRESSION_ALL_CHANS, chkDelayAll.checked ? 1 : 0, -1, true));
chkKsAll.addEventListener('change', () => engine.setParam(ParamIx.KEYSWITCH_START_ALL_CHANS, chkKsAll.checked ? 1 : 0, -1, true));
selKsStart.addEventListener('change', () => engine.setKeyswitchStart(Number(selKsStart.value)));
chkPitchWheel.addEventListener('change', () => engine.setParam(ParamIx.SYNFUL_PITCH_WHEEL_ENABLED, chkPitchWheel.checked ? 1 : 0, engine.state.currentChannel, true));
chkMidiCcAll.addEventListener('change', () => engine.setParam(ParamIx.MIDI_CC_ALL_CHANS, chkMidiCcAll.checked ? 1 : 0, -1, true));

for (const btn of locBtns) {
  btn.addEventListener('click', () => {
    engine.setParam(ParamIx.LOCALIZATION_MODE, Number(btn.dataset.loc), engine.state.currentChannel, true);
  });
}

document.getElementById('cl-all-notes-off')!.addEventListener('click', () => engine.allNotesOff());
document.getElementById('cl-load-def')!.addEventListener('click', () => engine.loadDefaultProgram());
document.getElementById('cl-save-def')!.addEventListener('click', () => engine.saveDefaultProgram());
document.getElementById('cl-help-btn')!.addEventListener('click', () => {
  window.open('https://github.com/piwicode/SynfulWebOrchestra#readme', '_blank', 'noopener');
});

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
      const prog = ch.programIx >= 0 ? snap.programs[ch.programIx] : undefined;
      chanModeSubs[c].textContent = prog ? (prog.modes[ch.modeIx] ?? '') : '';
    }
    chanLeds[c].classList.toggle('on', Boolean(snap.midiLedMask & (1 << c)));
  }

  const curCh = snap.channels[snap.currentChannel];
  const curProg = curCh && curCh.programIx >= 0 ? snap.programs[curCh.programIx] : undefined;
  if (curProg) {
    const modeHtml = curProg.modes.map((m, i) => `<option value="${i}">${m}</option>`).join('');
    if (modeSelect.innerHTML !== modeHtml) modeSelect.innerHTML = modeHtml;
    modeSelect.value = String(curCh.modeIx);
  } else {
    modeSelect.innerHTML = '<option value="0">—</option>';
  }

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
        if (ref.ccSelect) showMidiCc(ref.ccSelect, p.midiCc);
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
        if (ref.ccSelect) {
          ref.ccSelect.disabled = false;
          ref.ccSelect.parentElement!.classList.remove('disabled');
          showMidiCc(ref.ccSelect, gf.midiCc);
        }
      } else {
        ref.paramIx = -1;
        if (ref.ccSelect) {
          ref.ccSelect.disabled = true;
          ref.ccSelect.parentElement!.classList.add('disabled');
          showMidiCc(ref.ccSelect, -1);
        }
        ref.row.classList.add('disabled');
        ref.label.textContent = '';
        ref.val.textContent = '—';
      }
    }
  });

  for (const kb of knobBindings) {
    const p = snap.params[kb.paramIx];
    if (p) {
      kb.knob.setRange(p.min, p.max);
      kb.knob.setValue(p.value);
    }
  }

  const locVal = Math.round(snap.params[ParamIx.LOCALIZATION_MODE]?.value ?? 0);
  for (const btn of locBtns) {
    btn.classList.toggle('active', Number(btn.dataset.loc) === locVal);
  }

  chkGolden.checked = (snap.params[ParamIx.GOLDEN_RATIO]?.value ?? 0) > 0.5;
  chkConstrain.checked = (snap.params[ParamIx.CONSTRAIN_RATIO]?.value ?? 0) > 0.5;
  chkDelayExpr.checked = (snap.params[ParamIx.DELAY_FOR_EXPRESSION_ENABLED]?.value ?? 0) > 0.5;
  chkDelayAll.checked = (snap.params[ParamIx.DELAY_FOR_EXPRESSION_ALL_CHANS]?.value ?? 0) > 0.5;
  chkKsAll.checked = (snap.params[ParamIx.KEYSWITCH_START_ALL_CHANS]?.value ?? 0) > 0.5;
  chkPitchWheel.checked = (snap.params[ParamIx.SYNFUL_PITCH_WHEEL_ENABLED]?.value ?? 0) > 0.5;
  chkMidiCcAll.checked = (snap.params[ParamIx.MIDI_CC_ALL_CHANS]?.value ?? 0) > 0.5;
  if (snap.keyswitchStart >= 0 && snap.keyswitchStart <= 84) {
    selKsStart.value = String(snap.keyswitchStart);
  }
}

engine.subscribe(render);
