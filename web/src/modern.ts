import './styles/shared.css';
import './styles/modern.css';
import { SynfulEngine, ParamIx, type SynfulSnapshot } from './audio/engine';
import { WebMIDIController } from './midi/webmidi';
import { MidiFilePlayer } from './midi/midi-player';
import { mountTopBar } from './ui/shared/TopBar';
import { mountVirtualKeyboard } from './ui/shared/VirtualKeyboard';

const engine = new SynfulEngine();
const webMidi = new WebMIDIController(engine);
const midiPlayer = new MidiFilePlayer(engine);

(window as any).__synfulEngine = engine;
(window as any).__synfulMidiPlayer = midiPlayer;

mountTopBar(document.getElementById('topbar')!, engine, webMidi, midiPlayer, { activePage: 'modern' });

const QUICK_INSTRUMENTS = [
  'cello', 'clarinet', 'violin', 'viola', 'bass',
  'flute', 'oboe', 'enghorn', 'bassoon',
  'horn', 'hornb', 'trumpet', 'trombone',
];

const app = document.getElementById('synful-modern-app')!;
app.innerHTML = `
  <aside class="mod-card">
    <div class="mod-card-header">
      <h2 class="mod-card-title">16-Channel Rack</h2>
      <button id="mod-panic" class="tb-btn">Panic</button>
    </div>
    <div id="mod-chan-list" class="mod-chan-list"></div>
  </aside>

  <section class="mod-center">
    <div class="mod-card">
      <div class="mod-card-header">
        <h2 class="mod-card-title" id="mod-active-title">Channel 1 · Expression & Articulation</h2>
        <select id="mod-mode-select" class="mod-select" style="width:180px"></select>
      </div>
      <div id="mod-fader-grid" class="mod-fader-grid"></div>
    </div>

    <div class="mod-card">
      <div class="mod-card-header">
        <h2 class="mod-card-title">Acoustic Stage & Room</h2>
        <div id="mod-loc-seg" class="mod-seg" style="width:260px">
          <button data-loc="0">MIDI Pan</button>
          <button data-loc="1">Direct</button>
          <button data-loc="2">2 Walls</button>
          <button data-loc="3">4 Walls</button>
        </div>
      </div>
      <div class="mod-stage-wrap">
        <svg id="mod-stage-svg" class="mod-stage-svg" viewBox="0 0 240 180" aria-label="2D Acoustic Stage">
          <rect x="12" y="12" width="216" height="156" rx="6" fill="none" stroke="#3c4b64" stroke-dasharray="4 4" />
          <text x="120" y="26" fill="#6b7e9c" font-size="9" text-anchor="middle">BACK OF STAGE</text>
          <text x="120" y="162" fill="#6b7e9c" font-size="9" text-anchor="middle">AUDIENCE / LISTENER</text>
          <circle id="stage-listener" cx="120" cy="135" r="8" fill="#4b89ec" stroke="#fff" stroke-width="1.5" />
          <text id="stage-listener-lbl" x="120" y="150" fill="#9bc2ff" font-size="8" text-anchor="middle">Listener</text>
          <circle id="stage-player" cx="120" cy="65" r="9" fill="#e4b85b" stroke="#fff" stroke-width="1.5" />
          <text id="stage-player-lbl" x="120" y="52" fill="#f7d996" font-size="8" text-anchor="middle">Player</text>
        </svg>
        <div id="mod-room-sliders" class="mod-fader-grid"></div>
      </div>
    </div>
  </section>

  <aside class="mod-card">
    <div class="mod-card-header">
      <h2 class="mod-card-title">Ensemble & Section</h2>
    </div>
    <div id="mod-section-sliders" style="display:flex;flex-direction:column;gap:8px"></div>
    <div class="mod-card-header" style="margin-top:8px">
      <h2 class="mod-card-title">Instrument Cache (.isr)</h2>
    </div>
    <div id="mod-instr-chips" class="mod-instr-chips"></div>
  </aside>

  <section id="mod-keyboard" class="mod-kbd-dock"></section>
`;

mountVirtualKeyboard(document.getElementById('mod-keyboard')!, engine, 48, 84);

// 16-Channel Rack
const chanListEl = document.getElementById('mod-chan-list')!;
const chanRows: HTMLElement[] = [];
const chanSelects: HTMLSelectElement[] = [];
const chanLeds: HTMLElement[] = [];

for (let c = 0; c < 16; c++) {
  const row = document.createElement('div');
  row.className = 'mod-chan-row';
  row.innerHTML = `
    <span class="mod-led"></span>
    <span class="mod-chan-num">CH ${c + 1}</span>
    <select class="mod-select" aria-label="Channel ${c + 1} Program"></select>
  `;
  const sel = row.querySelector('select') as HTMLSelectElement;
  const led = row.querySelector('.mod-led') as HTMLElement;
  row.addEventListener('click', (e) => {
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
  chanListEl.appendChild(row);
  chanRows.push(row);
  chanSelects.push(sel);
  chanLeds.push(led);
}

const modeSelect = document.getElementById('mod-mode-select') as HTMLSelectElement;
modeSelect.addEventListener('change', () => {
  engine.setChannelMode(engine.state.currentChannel, Number(modeSelect.value));
});

document.getElementById('mod-panic')!.addEventListener('click', () => engine.allNotesOff());

// Sliders helper
interface SliderRef {
  item: HTMLDivElement;
  label: HTMLSpanElement;
  val: HTMLSpanElement;
  input: HTMLInputElement;
  paramIx: number;
  mappedSlot?: number;
}

function makeSlider(parent: HTMLElement, label: string, paramIx: number, mappedSlot?: number): SliderRef {
  const item = document.createElement('div');
  item.className = 'mod-slider-item';
  item.innerHTML = `
    <div class="mod-slider-head">
      <span class="sl-lbl">${label}</span>
      <span class="sl-val">0.00</span>
    </div>
    <input type="range" min="0" max="1" step="0.01" value="0.5" aria-label="${label}" />
  `;
  const ref: SliderRef = {
    item,
    label: item.querySelector('.sl-lbl') as HTMLSpanElement,
    val: item.querySelector('.sl-val') as HTMLSpanElement,
    input: item.querySelector('input') as HTMLInputElement,
    paramIx,
    mappedSlot,
  };
  ref.input.addEventListener('input', () => {
    const v = Number(ref.input.value);
    ref.val.textContent = v.toFixed(2);
    if (ref.paramIx >= 0) {
      engine.setParam(ref.paramIx, v, engine.state.currentChannel);
    }
  });
  parent.appendChild(item);
  return ref;
}

const faderGrid = document.getElementById('mod-fader-grid')!;
const allSliders: SliderRef[] = [
  makeSlider(faderGrid, 'Expression', ParamIx.EXPRESSION),
  makeSlider(faderGrid, 'Tune Orchestra', ParamIx.TUNE_ORCHESTRA),
  ...Array.from({ length: 10 }, (_, i) => makeSlider(faderGrid, `Param ${i + 1}`, -1, i)),
];

const roomSlidersEl = document.getElementById('mod-room-sliders')!;
allSliders.push(
  makeSlider(roomSlidersEl, 'Room Width', ParamIx.ROOM_SIZE_W),
  makeSlider(roomSlidersEl, 'Room Length', ParamIx.ROOM_SIZE_L),
  makeSlider(roomSlidersEl, 'Room Height', ParamIx.ROOM_SIZE_H),
  makeSlider(roomSlidersEl, 'Absorption', ParamIx.ABSORB)
);

const secSlidersEl = document.getElementById('mod-section-sliders')!;
allSliders.push(
  makeSlider(secSlidersEl, 'Players', ParamIx.NUM_PLAYERS),
  makeSlider(secSlidersEl, 'X Spread', ParamIx.X_SPREAD),
  makeSlider(secSlidersEl, 'Y Spread', ParamIx.Y_SPREAD),
  makeSlider(secSlidersEl, 'Time Spread', ParamIx.TIME_SPREAD),
  makeSlider(secSlidersEl, 'Detune', ParamIx.DETUNE),
  makeSlider(secSlidersEl, 'Vel Spread', ParamIx.VEL_SPREAD)
);

// Interactive 2D Stage Pad (drag Player dot)
const stageSvg = document.getElementById('mod-stage-svg') as unknown as SVGSVGElement;
const playerDot = document.getElementById('stage-player') as unknown as SVGCircleElement;
const playerLbl = document.getElementById('stage-player-lbl') as unknown as SVGTextElement;
const listenerDot = document.getElementById('stage-listener') as unknown as SVGCircleElement;
const listenerLbl = document.getElementById('stage-listener-lbl') as unknown as SVGTextElement;

let draggingStage = false;
const updatePlayerFromPointer = (ev: PointerEvent) => {
  const rect = stageSvg.getBoundingClientRect();
  const nx = Math.max(0, Math.min(1, (ev.clientX - rect.left) / rect.width));
  const ny = Math.max(0, Math.min(1, (ev.clientY - rect.top) / rect.height));
  const pxParam = engine.state.params[ParamIx.PLAYER_LOC_X];
  const pyParam = engine.state.params[ParamIx.PLAYER_LOC_Y];
  if (pxParam && pyParam) {
    const px = pxParam.min + nx * (pxParam.max - pxParam.min);
    const py = pyParam.min + (1 - ny) * (pyParam.max - pyParam.min);
    engine.setParam(ParamIx.PLAYER_LOC_X, px, engine.state.currentChannel, true);
    engine.setParam(ParamIx.PLAYER_LOC_Y, py, engine.state.currentChannel, true);
  }
};

stageSvg.addEventListener('pointerdown', (e) => {
  draggingStage = true;
  updatePlayerFromPointer(e);
});
window.addEventListener('pointermove', (e) => {
  if (draggingStage) updatePlayerFromPointer(e);
});
window.addEventListener('pointerup', () => {
  draggingStage = false;
});

const locBtns = Array.from(document.querySelectorAll('#mod-loc-seg button')) as HTMLButtonElement[];
for (const btn of locBtns) {
  btn.addEventListener('click', () => {
    engine.setParam(ParamIx.LOCALIZATION_MODE, Number(btn.dataset.loc), engine.state.currentChannel, true);
  });
}

// Instrument cache chips
const chipsEl = document.getElementById('mod-instr-chips')!;
const chipEls = new Map<string, HTMLButtonElement>();
for (const name of QUICK_INSTRUMENTS) {
  const btn = document.createElement('button');
  btn.className = 'mod-chip';
  btn.textContent = name;
  btn.addEventListener('click', async () => {
    if (!engine.state.audioStarted) await engine.start();
    await engine.ensureInstrument(name);
  });
  chipsEl.appendChild(btn);
  chipEls.set(name, btn);
}

const activeTitleEl = document.getElementById('mod-active-title')!;
let programsPopulated = false;

function render(snap: SynfulSnapshot) {
  if (!programsPopulated && snap.programs.length > 0) {
    programsPopulated = true;
    const html =
      '<option value="-1">—</option>' +
      snap.programs.map((p) => `<option value="${p.index}">${p.name}</option>`).join('');
    for (const sel of chanSelects) sel.innerHTML = html;
  }

  for (let c = 0; c < 16; c++) {
    const ch = snap.channels[c];
    chanRows[c].classList.toggle('selected', c === snap.currentChannel);
    if (programsPopulated && ch) chanSelects[c].value = String(ch.programIx);
    chanLeds[c].classList.toggle('on', Boolean(snap.midiLedMask & (1 << c)));
  }

  const curCh = snap.channels[snap.currentChannel];
  const curProg = curCh && curCh.programIx >= 0 ? snap.programs[curCh.programIx] : undefined;
  activeTitleEl.textContent = `Channel ${snap.currentChannel + 1}${curProg ? ` · ${curProg.name}` : ''}`;

  if (curProg) {
    const modeHtml = curProg.modes.map((m, i) => `<option value="${i}">${m}</option>`).join('');
    if (modeSelect.innerHTML !== modeHtml) modeSelect.innerHTML = modeHtml;
    modeSelect.value = String(curCh.modeIx);
  }

  for (const s of allSliders) {
    if (s.mappedSlot !== undefined) {
      const gf = snap.guiFaders[s.mappedSlot];
      if (gf && gf.mappedIx >= 0 && gf.name) {
        s.paramIx = gf.mappedIx;
        s.item.classList.remove('disabled');
        s.label.textContent = gf.name;
        s.input.min = String(gf.min);
        s.input.max = String(gf.max);
        s.input.step = String((gf.max - gf.min) / 200 || 0.01);
        s.input.value = String(gf.value);
        s.val.textContent = gf.value.toFixed(2);
      } else {
        s.paramIx = -1;
        s.item.classList.add('disabled');
        s.label.textContent = '—';
        s.val.textContent = '';
      }
    } else {
      const p = snap.params[s.paramIx];
      if (p) {
        s.input.min = String(p.min);
        s.input.max = String(p.max);
        s.input.step = String((p.max - p.min) / 100 || 0.01);
        s.input.value = String(p.value);
        s.val.textContent = p.value.toFixed(2);
      }
    }
  }

  // Update 2D stage dots
  const px = snap.params[ParamIx.PLAYER_LOC_X];
  const py = snap.params[ParamIx.PLAYER_LOC_Y];
  if (px && py && px.max > px.min && py.max > py.min) {
    const cx = 20 + ((px.value - px.min) / (px.max - px.min)) * 200;
    const cy = 160 - ((py.value - py.min) / (py.max - py.min)) * 135;
    playerDot.setAttribute('cx', cx.toFixed(1));
    playerDot.setAttribute('cy', cy.toFixed(1));
    playerLbl.setAttribute('x', cx.toFixed(1));
    playerLbl.setAttribute('y', (cy - 13).toFixed(1));
  }
  const lx = snap.params[ParamIx.LISTENER_LOC_X];
  const ly = snap.params[ParamIx.LISTENER_LOC_Y];
  if (lx && ly && lx.max > lx.min && ly.max > ly.min) {
    const cx = 20 + ((lx.value - lx.min) / (lx.max - lx.min)) * 200;
    const cy = 160 - ((ly.value - ly.min) / (ly.max - ly.min)) * 135;
    listenerDot.setAttribute('cx', cx.toFixed(1));
    listenerDot.setAttribute('cy', cy.toFixed(1));
    listenerLbl.setAttribute('x', cx.toFixed(1));
    listenerLbl.setAttribute('y', (cy + 16).toFixed(1));
  }

  const locVal = Math.round(snap.params[ParamIx.LOCALIZATION_MODE]?.value ?? 0);
  for (const btn of locBtns) {
    btn.classList.toggle('active', Number(btn.dataset.loc) === locVal);
  }

  for (const [name, btn] of chipEls.entries()) {
    btn.classList.toggle('loaded', snap.loadedInstrs.has(name));
  }
}

engine.subscribe(render);
