import { test, expect } from '@playwright/test';

const ARTIFACT_DIR = (globalThis as any).process?.env?.SYNFUL_SCREENSHOT_DIR || 'test-results';

test.describe('Synful Web Orchestra E2E', () => {
  test('Classic 674x631 UI: WASM AudioWorklet, cello+clarinet auto-load, WebMIDI, lazy load & demo playback', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });

    // Mock WebMIDI API before page load so we can test real WebMIDI routing end-to-end
    await page.addInitScript(() => {
      const mockInput: any = {
        id: 'mock-midi-1',
        name: 'Virtual Test Keyboard',
        manufacturer: 'SynfulTest',
        onmidimessage: null,
      };
      const inputs = new Map([[mockInput.id, mockInput]]);
      (window as any).__mockMidiInput = mockInput;
      Object.defineProperty(navigator, 'requestMIDIAccess', {
        configurable: true,
        value: async () => ({
          inputs,
          outputs: new Map(),
          onstatechange: null,
        }),
      });
    });

    await page.goto('/');

    // Verify 674x631 classic panel and extracted logo PNG
    const panel = page.locator('#synful-classic-panel');
    await expect(panel).toBeVisible();
    const box = await panel.boundingBox();
    expect(box?.width).toBe(674);
    expect(box?.height).toBe(631);

    const logoLoaded = await page.evaluate(() => {
      const img = document.querySelector('.classic-logo-img') as HTMLImageElement | null;
      return Boolean(img && img.complete && img.naturalWidth > 0);
    });
    expect(logoLoaded).toBe(true);

    // Start AudioWorklet + auto-load cello + clarinet
    await page.click('#btn-start-audio');
    await expect(page.locator('#btn-start-audio')).toHaveText('Audio Running', { timeout: 20_000 });

    const initialLoaded = await page.evaluate(() => {
      const eng = (window as any).__synfulEngine;
      return Array.from(eng.state.loadedInstrs).sort();
    });
    expect(initialLoaded).toEqual(['cello', 'clarinet']);

    // Verify WebMIDI mock device connected
    await expect(page.locator('#sel-midi-in')).toContainText('Virtual Test Keyboard');

    // Trigger note via mocked WebMIDI on channel 1 (cello) and verify non-zero AnalyserNode RMS
    const peakRmsMidi = await page.evaluate(async () => {
      const eng = (window as any).__synfulEngine;
      const inp = (window as any).__mockMidiInput;
      inp.onmidimessage?.({ data: new Uint8Array([0x90, 48, 110]) });
      let maxRms = 0;
      for (let i = 0; i < 20; i++) {
        await new Promise((r) => setTimeout(r, 40));
        maxRms = Math.max(maxRms, eng.getRmsLevel());
      }
      inp.onmidimessage?.({ data: new Uint8Array([0x80, 48, 0]) });
      return maxRms;
    });
    expect(peakRmsMidi).toBeGreaterThan(0.001);

    // Verify lazy loading when switching Channel 1 to violin
    const violinProgIdx = await page.evaluate(() => {
      const eng = (window as any).__synfulEngine;
      return eng.findProgramByName('violin');
    });
    expect(violinProgIdx).toBeGreaterThanOrEqual(0);
    await page.locator('.chan-cell[data-chan="0"] select').selectOption(String(violinProgIdx));
    await page.waitForFunction(() => (window as any).__synfulEngine.state.loadedInstrs.has('violin'), {
      timeout: 15_000,
    });

    // Capture screenshot of Classic UI
    await page.screenshot({ path: `${ARTIFACT_DIR}/classic-ui.png`, fullPage: false });

    // Play Horn Demo and verify audible audio
    await page.click('#btn-play-demo');
    await expect(page.locator('#btn-play-demo')).toHaveText('Playing...', { timeout: 20_000 });
    const peakRmsDemo = await page.evaluate(async () => {
      const eng = (window as any).__synfulEngine;
      let maxRms = 0;
      for (let i = 0; i < 25; i++) {
        await new Promise((r) => setTimeout(r, 50));
        maxRms = Math.max(maxRms, eng.getRmsLevel());
      }
      return maxRms;
    });
    expect(peakRmsDemo).toBeGreaterThan(0.001);
    await page.click('#btn-stop-demo');

    expect(errors).toEqual([]);
  });

  test('Modern Studio UI (/modern.html): renders 2D stage, plays keyboard, captures screenshot', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });

    await page.goto('/modern.html');
    await expect(page.locator('#mod-stage-svg')).toBeVisible();
    await expect(page.locator('#mod-chan-list .mod-chan-row')).toHaveCount(16);

    await page.click('#btn-start-audio');
    await expect(page.locator('#btn-start-audio')).toHaveText('Audio Running', { timeout: 20_000 });

    // Play C4 on virtual keyboard and check live RMS
    const c4Key = page.locator('#mod-keyboard button[data-note="60"]');
    await c4Key.dispatchEvent('pointerdown');
    const peakRms = await page.evaluate(async () => {
      const eng = (window as any).__synfulEngine;
      let maxRms = 0;
      for (let i = 0; i < 20; i++) {
        await new Promise((r) => setTimeout(r, 40));
        maxRms = Math.max(maxRms, eng.getRmsLevel());
      }
      return maxRms;
    });
    await c4Key.dispatchEvent('pointerup');
    expect(peakRms).toBeGreaterThan(0.001);

    await page.screenshot({ path: `${ARTIFACT_DIR}/modern-ui.png`, fullPage: false });
    expect(errors).toEqual([]);
  });
});
