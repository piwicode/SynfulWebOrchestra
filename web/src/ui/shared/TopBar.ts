import type { SynfulEngine } from '../../audio/engine';
import { DEMO_MIDIS } from '../../audio/params';
import type { MidiFilePlayer } from '../../midi/midi-player';
import type { WebMIDIController } from '../../midi/webmidi';

export interface TopBarOptions {
  activePage: 'classic' | 'modern';
}

export function mountTopBar(
  container: HTMLElement,
  engine: SynfulEngine,
  webMidi: WebMIDIController,
  midiPlayer: MidiFilePlayer,
  opts: TopBarOptions
) {
  container.innerHTML = `
    <div class="topbar-inner">
      <div class="topbar-group">
        <button id="btn-start-audio" class="tb-btn tb-btn-primary">Start Audio</button>
        <div class="tb-meter" title="Output Level"><div id="tb-meter-fill" class="tb-meter-fill"></div></div>
      </div>
      <div class="topbar-group">
        <label class="tb-label">MIDI In:
          <select id="sel-midi-in" class="tb-select"><option value="all">All WebMIDI Devices</option></select>
        </label>
        <span id="lbl-midi-status" class="tb-badge">WebMIDI...</span>
        <div class="tb-expr" title="CC11 Expression per MIDI channel (1–16)">
          ${Array.from({ length: 16 }, () => '<div class="tb-expr-bar"><div class="tb-expr-fill"></div></div>').join('')}
        </div>
      </div>
      <div class="topbar-group">
        <select id="sel-demo-midi" class="tb-select">
          ${DEMO_MIDIS.map((d) => `<option value="${d.id}">${d.label}</option>`).join('')}
        </select>
        <button id="btn-play-demo" class="tb-btn">Play Demo</button>
        <button id="btn-stop-demo" class="tb-btn">Stop</button>
        <label class="tb-btn tb-file-btn">Load .mid<input id="inp-midi-file" type="file" accept=".mid,.midi" hidden /></label>
      </div>
      <div class="topbar-group topbar-right">
        <span id="lbl-engine-status" class="tb-status">Idle</span>
        <nav class="tb-nav">
          <a href="./" class="tb-link ${opts.activePage === 'classic' ? 'active' : ''}">Classic UI</a>
          <a href="./modern.html" class="tb-link ${opts.activePage === 'modern' ? 'active' : ''}">Modern UI</a>
        </nav>
      </div>
    </div>
  `;

  const btnStart = container.querySelector('#btn-start-audio') as HTMLButtonElement;
  const selMidi = container.querySelector('#sel-midi-in') as HTMLSelectElement;
  const lblMidi = container.querySelector('#lbl-midi-status') as HTMLSpanElement;
  const selDemo = container.querySelector('#sel-demo-midi') as HTMLSelectElement;
  const btnPlay = container.querySelector('#btn-play-demo') as HTMLButtonElement;
  const btnStop = container.querySelector('#btn-stop-demo') as HTMLButtonElement;
  const inpFile = container.querySelector('#inp-midi-file') as HTMLInputElement;
  const lblStatus = container.querySelector('#lbl-engine-status') as HTMLSpanElement;
  const meterFill = container.querySelector('#tb-meter-fill') as HTMLDivElement;
  const exprFills = Array.from(container.querySelectorAll<HTMLDivElement>('.tb-expr-fill'));
  const exprShown = new Int16Array(16).fill(-1);

  btnStart.addEventListener('click', async () => {
    btnStart.disabled = true;
    btnStart.textContent = 'Starting...';
    try {
      await engine.start();
      await webMidi.init();
      btnStart.textContent = 'Audio Running';
      btnStart.classList.add('running');
    } catch (err) {
      btnStart.disabled = false;
      btnStart.textContent = 'Retry Audio';
      lblStatus.textContent = String(err);
    }
  });

  selMidi.addEventListener('change', () => {
    webMidi.setSelectedDevice(selMidi.value);
  });

  btnPlay.addEventListener('click', async () => {
    const demo = DEMO_MIDIS.find((d) => d.id === selDemo.value) ?? DEMO_MIDIS[0];
    btnPlay.disabled = true;
    btnPlay.textContent = 'Loading...';
    try {
      await midiPlayer.playDemo(demo);
      btnStart.textContent = 'Audio Running';
      btnStart.classList.add('running');
      btnStart.disabled = true;
      btnPlay.textContent = 'Playing...';
    } catch (err) {
      btnPlay.disabled = false;
      btnPlay.textContent = 'Play Demo';
      lblStatus.textContent = String(err);
    }
  });

  btnStop.addEventListener('click', () => {
    midiPlayer.stop();
    engine.allNotesOff();
  });

  inpFile.addEventListener('change', async () => {
    const file = inpFile.files?.[0];
    if (!file) return;
    const bytes = new Uint8Array(await file.arrayBuffer());
    await midiPlayer.playBuffer(bytes, file.name);
  });

  midiPlayer.setListener((playing) => {
    btnPlay.disabled = playing;
    btnPlay.textContent = playing ? 'Playing...' : 'Play Demo';
  });

  engine.subscribe((snap) => {
    lblStatus.textContent = snap.loadingStatus;
    if (snap.audioStarted) {
      btnStart.textContent = 'Audio Running';
      btnStart.classList.add('running');
      btnStart.disabled = true;
    }
  });

  webMidi.subscribe((devices, selectedId, lastEvent) => {
    const curVal = selectedId;
    selMidi.innerHTML = `<option value="all">All WebMIDI (${devices.length})</option>` +
      devices.map((d) => `<option value="${d.id}">${d.name}</option>`).join('');
    selMidi.value = curVal;
    lblMidi.textContent = lastEvent;
  });

  // Live RMS meter animation loop
  const updateMeter = () => {
    const rms = engine.getRmsLevel();
    const pct = Math.min(100, Math.round(Math.sqrt(rms) * 260));
    meterFill.style.width = `${pct}%`;
    for (let ch = 0; ch < 16; ch++) {
      const v = engine.expression[ch];
      if (v !== exprShown[ch]) {
        exprShown[ch] = v;
        exprFills[ch].style.height = `${Math.round((v / 127) * 100)}%`;
      }
    }
    requestAnimationFrame(updateMeter);
  };
  requestAnimationFrame(updateMeter);
}
