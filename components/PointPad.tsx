import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import type { ErasePoint } from '../shared/contracts/image-pet';

export const unitPoint = (value: number) => Math.round(Math.min(1, Math.max(0, value)) * 1000) / 1000;

// 그림 위의 한 점을 마우스, 터치 또는 방향키와 Enter로 고른다. 좌표는 그림 안의 0~1 비율이다.
export function PointPad({ face, points, mark, radius = 0.02, label, disabled, onPick }: {
  face?: HTMLCanvasElement; points: readonly ErasePoint[]; mark: 'ring' | 'eye'; radius?: number;
  label: string; disabled: boolean; onPick: (point: ErasePoint) => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [cursor, setCursor] = useState<ErasePoint>([0.5, 0.5]);
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    const surface = canvas.current, ctx = surface?.getContext('2d');
    if (!surface || !ctx || !face) return;
    if (surface.width !== face.width || surface.height !== face.height) { surface.width = face.width; surface.height = face.height; }
    ctx.clearRect(0, 0, surface.width, surface.height);
    ctx.drawImage(face, 0, 0);
    const long = Math.max(face.width, face.height), r = Math.max(3, long * radius);
    const outline = (draw: () => void) => {
      for (const [color, width] of [['#fff', Math.max(2, long * 0.012)], ['#93425a', Math.max(1, long * 0.005)]] as const) {
        ctx.strokeStyle = color; ctx.lineWidth = width;
        ctx.beginPath(); draw(); ctx.stroke();
      }
    };
    for (const [u, v] of points) {
      const x = u * face.width, y = v * face.height;
      outline(() => ctx.arc(x, y, r, 0, Math.PI * 2));
      if (mark === 'eye') { ctx.fillStyle = '#93425a'; ctx.beginPath(); ctx.arc(x, y, Math.max(1.5, r * 0.18), 0, Math.PI * 2); ctx.fill(); }
    }
    if (focused) {
      const x = cursor[0] * face.width, y = cursor[1] * face.height, arm = Math.max(6, long * 0.05);
      outline(() => { ctx.moveTo(x - arm, y); ctx.lineTo(x + arm, y); ctx.moveTo(x, y - arm); ctx.lineTo(x, y + arm); });
    }
  }, [face, points, cursor, focused, mark, radius]);

  function press(event: PointerEvent<HTMLCanvasElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    if (!box.width || !box.height) return;
    const point: ErasePoint = [unitPoint((event.clientX - box.left) / box.width), unitPoint((event.clientY - box.top) / box.height)];
    setCursor(point);
    if (!disabled) onPick(point);
  }
  function key(event: KeyboardEvent<HTMLCanvasElement>) {
    const step = event.shiftKey ? 0.1 : 0.02;
    const move = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[event.key];
    if (move) setCursor(([u, v]) => [unitPoint(u + move[0]!), unitPoint(v + move[1]!)]);
    else if (event.key === 'Enter' || event.key === ' ') { if (!disabled) onPick(cursor); }
    else return;
    event.preventDefault();
  }
  return <canvas ref={canvas} className="point-pad" hidden={!face} tabIndex={0} role="application" aria-label={label}
    style={face && { aspectRatio: `${face.width} / ${face.height}`, width: `min(100%, ${Math.round(220 * face.width / face.height)}px)` }}
    onPointerDown={press} onKeyDown={key} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} />;
}
