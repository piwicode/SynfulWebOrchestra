import type { SynfulEngine } from '../../audio/engine';
import { DEMO_MIDIS } from '../../audio/params';
import type { MidiFilePlayer } from '../../midi/midi-player';
import type { WebMIDIController } from '../../midi/webmidi';

// Special entries of the demo menu: the "Load .mid file…" action and the last loaded file.
const LOAD_FILE_VALUE = '__load';
const LOADED_FILE_VALUE = '__file';

export function mountTopBar(
  container: HTMLElement,
  engine: SynfulEngine,
  webMidi: WebMIDIController,
  midiPlayer: MidiFilePlayer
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
          <option value="${LOAD_FILE_VALUE}">Load .mid file…</option>
        </select>
        <input id="inp-midi-file" type="file" accept=".mid,.midi" hidden />
        <button id="btn-play-demo" class="tb-btn">Play Demo</button>
      </div>
    </div>
  `;

  const btnStart = container.querySelector('#btn-start-audio') as HTMLButtonElement;
  const selMidi = container.querySelector('#sel-midi-in') as HTMLSelectElement;
  const lblMidi = container.querySelector('#lbl-midi-status') as HTMLSpanElement;
  const selDemo = container.querySelector('#sel-demo-midi') as HTMLSelectElement;
  const btnPlay = container.querySelector('#btn-play-demo') as HTMLButtonElement;
  const inpFile = container.querySelector('#inp-midi-file') as HTMLInputElement;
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
      btnStart.title = String(err);
    }
  });

  selMidi.addEventListener('change', () => {
    webMidi.setSelectedDevice(selMidi.value);
  });

  let loadedFile: { name: string; bytes: Uint8Array } | null = null;
  let prevDemoValue = selDemo.value;

  // One button toggles playback: "Play Demo" → "Loading..." → "Stop" while playing.
  let playing = false;
  let loading = false;
  const showPlaying = (isPlaying: boolean) => {
    playing = isPlaying;
    btnPlay.disabled = false;
    btnPlay.textContent = isPlaying ? 'Stop' : 'Play Demo';
    btnPlay.classList.toggle('playing', isPlaying);
  };

  const play = async () => {
    loading = true;
    btnPlay.disabled = true;
    btnPlay.textContent = 'Loading...';
    btnPlay.title = '';
    try {
      if (selDemo.value === LOADED_FILE_VALUE && loadedFile) {
        await midiPlayer.playBuffer(loadedFile.bytes, loadedFile.name);
      } else {
        const demo = DEMO_MIDIS.find((d) => d.id === selDemo.value) ?? DEMO_MIDIS[0];
        await midiPlayer.playDemo(demo);
      }
      btnStart.textContent = 'Audio Running';
      btnStart.classList.add('running');
      btnStart.disabled = true;
      showPlaying(true);
    } catch (err) {
      showPlaying(false);
      btnPlay.title = String(err);
    } finally {
      loading = false;
    }
  };

  const stop = () => {
    midiPlayer.stop();
    engine.allNotesOff();
  };

  btnPlay.addEventListener('click', () => {
    if (playing) stop();
    else void play();
  });

  selDemo.addEventListener('change', () => {
    if (selDemo.value === LOAD_FILE_VALUE) {
      // An action, not a selection: keep the current entry and open the file picker.
      selDemo.value = prevDemoValue;
      inpFile.click();
    } else {
      prevDemoValue = selDemo.value;
      // Switching demos while one plays starts the newly selected one (play() stops the old).
      if (playing) void play();
    }
  });

  inpFile.addEventListener('change', async () => {
    const file = inpFile.files?.[0];
    inpFile.value = ''; // allow picking the same file again
    if (!file) return;
    loadedFile = { name: file.name, bytes: new Uint8Array(await file.arrayBuffer()) };
    let opt = selDemo.querySelector<HTMLOptionElement>(`option[value="${LOADED_FILE_VALUE}"]`);
    if (!opt) {
      opt = document.createElement('option');
      opt.value = LOADED_FILE_VALUE;
      selDemo.insertBefore(opt, selDemo.querySelector(`option[value="${LOAD_FILE_VALUE}"]`));
    }
    opt.textContent = file.name;
    selDemo.value = prevDemoValue = LOADED_FILE_VALUE;
    await play();
  });

  midiPlayer.setListener((isPlaying) => {
    // Ignore the player's own stop() at the start of loading, and the 100 Hz progress ticks.
    if (!loading && isPlaying !== playing) showPlaying(isPlaying);
  });

  engine.subscribe((snap) => {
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
