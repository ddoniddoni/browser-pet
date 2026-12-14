import { t, uiLanguage } from '../../../shared/i18n';
import type { Point, Viewport } from '../core/interaction';
import { maxPaws, nextPaw, noteText, pawSize } from '../core/mischief';

const svg = 'http://www.w3.org/2000/svg';

function pawShape() {
  const icon = document.createElementNS(svg, 'svg');
  icon.setAttribute('viewBox', '0 0 20 20');
  icon.setAttribute('aria-hidden', 'true');
  for (const [cx, cy, rx, ry] of [[10, 13.2, 4.6, 3.9], [4.4, 7.6, 1.9, 2.4], [8, 4.6, 1.9, 2.5], [12, 4.6, 1.9, 2.5], [15.6, 7.6, 1.9, 2.4]] as const) {
    const pad = document.createElementNS(svg, 'ellipse');
    pad.setAttribute('cx', String(cx)); pad.setAttribute('cy', String(cy));
    pad.setAttribute('rx', String(rx)); pad.setAttribute('ry', String(ry));
    icon.append(pad);
  }
  return icon;
}

// 장난 모드의 발자국과 쪽지. 펫 상자 바깥의 같은 Shadow DOM 층에만 그리고 원래 페이지는 건드리지 않는다.
export function createMischief(layer: HTMLElement) {
  layer.className = 'pet-mischief';
  let last: Point | undefined;
  let side: 1 | -1 = 1;
  let note: HTMLElement | undefined;
  let seenNote = -1;

  function walk(feet: Point, size: number) {
    const step = nextPaw(last, feet, size, side);
    if (!step) return;
    last = step.anchor;
    if (!step.paw) return;
    side = side === 1 ? -1 : 1;
    const paw = document.createElement('span');
    const width = pawSize(size);
    paw.className = 'pet-paw';
    paw.style.width = paw.style.height = width + 'px';
    paw.style.transform = `translate(${step.paw.x - width / 2}px, ${step.paw.y - width / 2}px) rotate(${step.paw.angle}deg)`;
    paw.setAttribute('aria-hidden', 'true');
    paw.append(pawShape());
    paw.addEventListener('animationend', () => paw.remove(), { once: true });
    layer.append(paw);
    const paws = layer.querySelectorAll('.pet-paw');
    for (let i = 0; i < paws.length - maxPaws; i++) paws[i]!.remove();
  }

  // 멈추거나 들려 있으면 다음 걸음은 새 자리에서 시작한다.
  function rest() { last = undefined; }

  function closeNote(restoreTo?: HTMLElement) {
    if (!note) return;
    note.remove();
    note = undefined;
    restoreTo?.focus({ preventScroll: true });
  }

  // 같은 쪽지 차례에는 한 번만 놓는다. 이미 놓인 쪽지가 있으면 그 차례를 건너뛴다.
  function drop(index: number, feet: Point, size: number, view: Viewport, reduced: boolean, returnFocus: HTMLElement) {
    if (seenNote === index) return false;
    seenNote = index;
    if (note) return false;
    const paper = document.createElement('div');
    paper.className = 'pet-note';
    paper.lang = uiLanguage;
    paper.setAttribute('role', 'note');
    paper.toggleAttribute('data-still', reduced);
    const text = document.createElement('p');
    text.textContent = t(noteText(index));
    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'pet-note-close';
    close.textContent = '×';
    close.setAttribute('aria-label', t('noteClose'));
    close.addEventListener('click', event => { if (event.isTrusted) closeNote(event.detail === 0 ? returnFocus : undefined); });
    paper.append(text, close);
    layer.append(paper);
    const width = paper.offsetWidth, height = paper.offsetHeight;
    // 펫을 가리지 않도록 오른쪽 옆에, 자리가 없으면 왼쪽 옆에 둔다.
    const gap = size / 2 + 6;
    const side = feet.x + gap + width + 8 <= view.width ? feet.x + gap : feet.x - gap - width;
    const x = Math.min(Math.max(8, side), view.width - width - 8);
    const y = Math.min(Math.max(8, feet.y - height), view.height - height - 8);
    paper.style.left = x + 'px';
    paper.style.top = y + 'px';
    note = paper;
    return text.textContent;
  }

  function clear() {
    last = undefined;
    note = undefined;
    layer.replaceChildren();
  }

  return { walk, rest, drop, clear, hasNote: () => !!note };
}
