import { t, uiLanguage } from '../../../shared/i18n';
import type { Point, Viewport } from '../core/interaction';

const flingMs = 350;
const idleMs = 10_000;
const clamp = (v: number, low: number, high: number) => Math.max(low, Math.min(high, v));

// 놓기 직전 0.1초의 빠르기로 공이 더 굴러갈 자리를 정한다. 천천히 놓으면 놓은 자리에 떨어진다.
export function flingTarget(samples: { x: number; y: number; at: number }[], view: Viewport, radius: number): Point | null {
  const last = samples[samples.length - 1];
  if (!last) return null;
  const recent = samples.filter(s => last.at - s.at <= 100);
  const first = recent[0] ?? last;
  const dt = Math.max(16, last.at - first.at);
  const vx = (last.x - first.x) / dt, vy = (last.y - first.y) / dt;
  return { x: clamp(last.x + vx * flingMs, radius, view.width - radius), y: clamp(last.y + vy * flingMs, radius, view.height - radius) };
}

// 메뉴에서 공 던지기를 마우스로 누르면 펫 앞에 공을 내려놓는다. 끌어서 놓으면 그 방향과 세기로 던진다.
export function createBallAim(layer: HTMLElement, handlers: { onThrow: (target: Point | null) => void; onCancel: () => void }) {
  let ball: HTMLButtonElement | undefined;
  let marker: HTMLElement | undefined;
  let timer: number | undefined;
  let home: Point = { x: 0, y: 0 };
  let view: Viewport = { width: 0, height: 0, size: 0 };
  let radius = 0;
  let samples: { x: number; y: number; at: number }[] = [];
  let dragging: number | undefined;

  function place(element: HTMLElement, at: Point, r: number) {
    element.style.transform = `translate(${at.x - r}px, ${at.y - r}px)`;
  }

  function stop() {
    window.clearTimeout(timer);
    ball?.remove(); marker?.remove();
    ball = marker = undefined;
    dragging = undefined;
    samples = [];
  }

  function finish(target: Point | null) {
    stop();
    handlers.onThrow(target);
  }

  function cancel() {
    if (!ball) return;
    stop();
    handlers.onCancel();
  }

  function start(at: Point, r: number, viewport: Viewport) {
    stop();
    home = at; view = viewport; radius = Math.max(14, r);
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'pet-aim-ball';
    button.lang = uiLanguage;
    button.setAttribute('aria-label', t('aimBall'));
    button.style.width = button.style.height = 2 * radius + 'px';
    const hint = document.createElement('span');
    hint.className = 'pet-aim-hint';
    hint.textContent = t('aimHint');
    hint.setAttribute('aria-hidden', 'true');
    button.append(hint);
    const spot = document.createElement('span');
    spot.className = 'pet-aim-target';
    spot.hidden = true;
    spot.setAttribute('aria-hidden', 'true');
    place(button, home, radius);
    layer.append(spot, button);
    ball = button; marker = spot;

    button.addEventListener('pointerdown', event => {
      if (!event.isTrusted || event.button !== 0 || dragging !== undefined) return;
      event.preventDefault();
      dragging = event.pointerId;
      button.setPointerCapture(event.pointerId);
      button.dataset.held = '';
      samples = [{ x: event.clientX, y: event.clientY, at: event.timeStamp }];
      window.clearTimeout(timer);
    });
    button.addEventListener('pointermove', event => {
      if (event.pointerId !== dragging) return;
      samples.push({ x: event.clientX, y: event.clientY, at: event.timeStamp });
      if (samples.length > 12) samples.shift();
      place(button, { x: event.clientX, y: event.clientY }, radius);
      const landing = flingTarget(samples, view, radius);
      if (landing && marker) { marker.hidden = false; place(marker, landing, 9); }
    });
    button.addEventListener('pointerup', event => {
      if (event.pointerId !== dragging) return;
      samples.push({ x: event.clientX, y: event.clientY, at: event.timeStamp });
      const moved = Math.hypot(event.clientX - home.x, event.clientY - home.y) >= 8;
      finish(moved ? flingTarget(samples, view, radius) : null);
    });
    button.addEventListener('pointercancel', event => {
      if (event.pointerId === dragging) cancel();
    });
    // 키보드로는 Enter나 Space로 기본 방향으로 던지고 Esc로 내려놓는다.
    button.addEventListener('keydown', event => {
      if (event.key === 'Escape') { event.preventDefault(); cancel(); }
    });
    button.addEventListener('click', event => {
      if (event.isTrusted && event.detail === 0 && dragging === undefined) finish(null);
    });
    timer = window.setTimeout(cancel, idleMs);
    button.focus({ preventScroll: true });
  }

  return { start, cancel, stop, active: () => !!ball };
}
