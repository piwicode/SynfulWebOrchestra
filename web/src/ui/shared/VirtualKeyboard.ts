import type { SynfulEngine } from '../../audio/engine';

const BLACK_NOTES = new Set([1, 3, 6, 8, 10]);
const KEY_MAP: Record<string, number> = {
  a: 60, w: 61, s: 62, e: 63, d: 64, f: 65, t: 66,
  g: 67, y: 68, h: 69, u: 70, j: 71, k: 72, o: 73, l: 74,
};

export function mountVirtualKeyboard(
  container: HTMLElement,
  engine: SynfulEngine,
  startNote = 48,
  endNote = 84
): () => void {
  container.classList.add('synful-kbd');
  container.innerHTML = '';

  const whiteKeys: HTMLButtonElement[] = [];
  const activeNotes = new Set<number>();
  const keyEls = new Map<number, HTMLButtonElement>();
  let pointerDown = false;

  const whiteWrap = document.createElement('div');
  whiteWrap.className = 'kbd-whites';
  const blackWrap = document.createElement('div');
  blackWrap.className = 'kbd-blacks';
  container.append(whiteWrap, blackWrap);

  const noteOn = async (note: number) => {
    if (activeNotes.has(note)) return;
    if (!engine.state.audioStarted) {
      await engine.start();
    }
    activeNotes.add(note);
    keyEls.get(note)?.classList.add('active');
    const ch = engine.state.currentChannel & 0x0f;
    engine.sendMidi(0x90 | ch, note, 100);
  };

  const noteOff = (note: number) => {
    if (!activeNotes.has(note)) return;
    activeNotes.delete(note);
    keyEls.get(note)?.classList.remove('active');
    const ch = engine.state.currentChannel & 0x0f;
    engine.sendMidi(0x80 | ch, note, 0);
  };

  let whiteIndex = 0;
  const whiteCount = Array.from({ length: endNote - startNote + 1 }, (_, i) => startNote + i).filter(
    (n) => !BLACK_NOTES.has(n % 12)
  ).length;

  for (let note = startNote; note <= endNote; note++) {
    const isBlack = BLACK_NOTES.has(note % 12);
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.dataset.note = String(note);
    btn.setAttribute('aria-label', `MIDI Note ${note}`);

    if (!isBlack) {
      btn.className = 'kbd-key kbd-white';
      if (note % 12 === 0) {
        btn.textContent = `C${Math.floor(note / 12) - 1}`;
      }
      whiteWrap.appendChild(btn);
      whiteKeys.push(btn);
      whiteIndex++;
    } else {
      btn.className = 'kbd-key kbd-black';
      const leftPct = ((whiteIndex - 0.32) / whiteCount) * 100;
      btn.style.left = `${leftPct}%`;
      btn.style.width = `${(0.64 / whiteCount) * 100}%`;
      blackWrap.appendChild(btn);
    }

    keyEls.set(note, btn);

    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      pointerDown = true;
      void noteOn(note);
    });
    btn.addEventListener('pointerenter', () => {
      if (pointerDown) void noteOn(note);
    });
    btn.addEventListener('pointerleave', () => {
      if (pointerDown) noteOff(note);
    });
    btn.addEventListener('pointerup', () => {
      pointerDown = false;
      noteOff(note);
    });
  }

  const onWindowUp = () => {
    if (!pointerDown) return;
    pointerDown = false;
    for (const n of [...activeNotes]) noteOff(n);
  };
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.repeat || e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
    const note = KEY_MAP[e.key.toLowerCase()];
    if (note !== undefined) void noteOn(note);
  };
  const onKeyUp = (e: KeyboardEvent) => {
    const note = KEY_MAP[e.key.toLowerCase()];
    if (note !== undefined) noteOff(note);
  };

  window.addEventListener('pointerup', onWindowUp);
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);

  return () => {
    window.removeEventListener('pointerup', onWindowUp);
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
  };
}
