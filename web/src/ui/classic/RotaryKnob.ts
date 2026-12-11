// Authentic SVG 270-degree rotary knob with vertical drag & scroll-wheel interaction

export interface RotaryKnobHandle {
  el: HTMLElement;
  setRange(min: number, max: number): void;
  setValue(value: number): void;
  setDisabled(disabled: boolean): void;
}

const START_DEG = -135;
const END_DEG = 135;
const CX = 18;
const CY = 18;
const R = 13;

function polarToCart(deg: number, r = R) {
  const rad = ((deg - 90) * Math.PI) / 180;
  return { x: CX + r * Math.cos(rad), y: CY + r * Math.sin(rad) };
}

function describeArc(startDeg: number, endDeg: number, r = R): string {
  const s = polarToCart(startDeg, r);
  const e = polarToCart(endDeg, r);
  const largeArc = endDeg - startDeg > 180 ? 1 : 0;
  return `M ${s.x.toFixed(2)} ${s.y.toFixed(2)} A ${r} ${r} 0 ${largeArc} 1 ${e.x.toFixed(2)} ${e.y.toFixed(2)}`;
}

export function createRotaryKnob(
  label: string,
  tooltip: string,
  onChange: (value: number) => void
): RotaryKnobHandle {
  let min = 0;
  let max = 1;
  let value = 0.5;
  let disabled = false;

  const el = document.createElement('div');
  el.className = 'rotary-knob';
  el.title = tooltip;
  el.innerHTML = `
    <svg class="rk-svg" viewBox="0 0 36 36" width="32" height="32" role="slider" tabindex="0" aria-label="${label}">
      <path class="rk-track" d="${describeArc(START_DEG, END_DEG)}" />
      <path class="rk-arc" d="${describeArc(START_DEG, START_DEG + 1)}" />
      <circle class="rk-body" cx="${CX}" cy="${CY}" r="10.2" />
      <line class="rk-pointer" x1="${CX}" y1="${CY}" x2="${CX}" y2="${CY - 8.5}" />
    </svg>
    <span class="rk-val">0.0</span>
    <span class="rk-lbl">${label}</span>
  `;

  const svg = el.querySelector('.rk-svg') as SVGSVGElement;
  const arcPath = el.querySelector('.rk-arc') as SVGPathElement;
  const pointerLine = el.querySelector('.rk-pointer') as SVGLineElement;
  const valEl = el.querySelector('.rk-val') as HTMLSpanElement;

  const updateVisual = () => {
    const span = max - min || 1;
    const norm = Math.max(0, Math.min(1, (value - min) / span));
    const deg = START_DEG + norm * (END_DEG - START_DEG);
    const tip = polarToCart(deg, 8.8);
    pointerLine.setAttribute('x2', tip.x.toFixed(2));
    pointerLine.setAttribute('y2', tip.y.toFixed(2));
    arcPath.setAttribute('d', describeArc(START_DEG, Math.max(START_DEG + 0.5, deg)));
    valEl.textContent = Math.abs(max - min) >= 20 ? value.toFixed(1) : value.toFixed(2);
    svg.setAttribute('aria-valuemin', String(min));
    svg.setAttribute('aria-valuemax', String(max));
    svg.setAttribute('aria-valuenow', value.toFixed(2));
  };

  let dragging = false;
  let startY = 0;
  let startVal = 0;

  svg.addEventListener('pointerdown', (e) => {
    if (disabled) return;
    e.preventDefault();
    dragging = true;
    startY = e.clientY;
    startVal = value;
    svg.setPointerCapture(e.pointerId);
  });

  svg.addEventListener('pointermove', (e) => {
    if (!dragging || disabled) return;
    const dy = startY - e.clientY;
    const next = Math.max(min, Math.min(max, startVal + (dy / 110) * (max - min)));
    if (next !== value) {
      value = next;
      updateVisual();
      onChange(value);
    }
  });

  svg.addEventListener('pointerup', (e) => {
    if (!dragging) return;
    dragging = false;
    try { svg.releasePointerCapture(e.pointerId); } catch {}
  });

  svg.addEventListener('wheel', (e) => {
    if (disabled) return;
    e.preventDefault();
    const step = (max - min) * 0.025;
    const next = Math.max(min, Math.min(max, value + (e.deltaY < 0 ? step : -step)));
    if (next !== value) {
      value = next;
      updateVisual();
      onChange(value);
    }
  }, { passive: false });

  updateVisual();

  return {
    el,
    setRange(newMin: number, newMax: number) {
      min = newMin;
      max = newMax;
      updateVisual();
    },
    setValue(newVal: number) {
      if (dragging) return;
      value = newVal;
      updateVisual();
    },
    setDisabled(isDisabled: boolean) {
      disabled = isDisabled;
      el.classList.toggle('disabled', isDisabled);
    },
  };
}
