import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { maxErasePoints, type ErasePoint, type ImageLook } from '../shared/contracts/image-pet';
import { makeSticker } from '../shared/images/sticker';
import { t } from '../shared/i18n';

const clamp = (value: number) => Math.round(Math.min(1, Math.max(0, value)) * 1000) / 1000;

// 자동 제거가 남긴 배경을 눌러서 지운다. 좌표를 단순하게 유지하려고 입체 효과와 여백 자르기 없이 보여 준다.
export function CutoutTouchUp({ image, look, onChange, disabled }: {
  image: string; look: ImageLook; onChange: (next: ImageLook) => void; disabled: boolean;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [face, setFace] = useState<HTMLCanvasElement>();
  const [cursor, setCursor] = useState<ErasePoint>([0.5, 0.5]);
  const [focused, setFocused] = useState(false);
  const { tolerance, erase } = look;
  const points = erase ?? [];
  const full = points.length >= maxErasePoints;

  useEffect(() => {
    let live = true;
    void makeSticker(image, { cutout: true, relief: false, ...(tolerance && { tolerance }), ...(erase && { erase }) })
      .then(sticker => { if (live) setFace(sticker.face); }, () => { if (live) setFace(undefined); });
    return () => { live = false; };
  }, [image, tolerance, erase]);

  useEffect(() => {
    const surface = canvas.current, ctx = surface?.getContext('2d');
    if (!surface || !ctx || !face) return;
    if (surface.width !== face.width || surface.height !== face.height) { surface.width = face.width; surface.height = face.height; }
    ctx.clearRect(0, 0, surface.width, surface.height);
    ctx.drawImage(face, 0, 0);
    const radius = Math.max(3, Math.max(face.width, face.height) * 0.02);
    const ring = (draw: () => void) => {
      for (const [color, width] of [['#fff', radius * 0.9], ['#93425a', radius * 0.4]] as const) {
        ctx.strokeStyle = color; ctx.lineWidth = width;
        ctx.beginPath(); draw(); ctx.stroke();
      }
    };
    for (const [u, v] of erase ?? []) {
      const x = u * face.width, y = v * face.height;
      ring(() => ctx.arc(x, y, radius, 0, Math.PI * 2));
    }
    if (focused) {
      const x = cursor[0] * face.width, y = cursor[1] * face.height, arm = radius * 2.4;
      ring(() => { ctx.moveTo(x - arm, y); ctx.lineTo(x + arm, y); ctx.moveTo(x, y - arm); ctx.lineTo(x, y + arm); });
    }
  }, [face, erase, cursor, focused]);

  function add(u: number, v: number) {
    if (disabled || full || !face) return;
    const point: ErasePoint = [clamp(u), clamp(v)];
    const x = Math.min(face.width - 1, Math.floor(point[0] * face.width));
    const y = Math.min(face.height - 1, Math.floor(point[1] * face.height));
    // 이미 지워진 자리는 저장할 필요가 없다.
    if ((face.getContext('2d')?.getImageData(x, y, 1, 1).data[3] ?? 0) < 16) return;
    onChange({ ...look, erase: [...points, point] });
  }
  function keep(rest: ErasePoint[]) {
    const next = { ...look };
    if (rest.length) next.erase = rest; else delete next.erase;
    onChange(next);
  }
  function press(event: PointerEvent<HTMLCanvasElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    if (!box.width || !box.height) return;
    const u = (event.clientX - box.left) / box.width, v = (event.clientY - box.top) / box.height;
    setCursor([clamp(u), clamp(v)]);
    add(u, v);
  }
  function key(event: KeyboardEvent<HTMLCanvasElement>) {
    const step = event.shiftKey ? 0.1 : 0.02;
    const move = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[event.key];
    if (move) setCursor(([u, v]) => [clamp(u + move[0]!), clamp(v + move[1]!)]);
    else if (event.key === 'Enter' || event.key === ' ') add(cursor[0], cursor[1]);
    else return;
    event.preventDefault();
  }
  return <div className="touch-up">
    <p className="touch-up-hint">{t('imageTouchUpHint')}</p>
    <canvas ref={canvas} hidden={!face} tabIndex={disabled ? -1 : 0} role="application" aria-label={t('imageTouchUpCanvas')}
      style={face && { aspectRatio: `${face.width} / ${face.height}`, width: `min(100%, ${Math.round(220 * face.width / face.height)}px)` }}
      onPointerDown={press} onKeyDown={key} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} />
    <div className="touch-up-actions">
      <span aria-live="polite">{points.length} / {maxErasePoints}</span>
      <button type="button" disabled={!points.length} onClick={() => keep(points.slice(0, -1))}>{t('imageTouchUpUndo')}</button>
      <button type="button" disabled={!points.length} onClick={() => keep([])}>{t('imageTouchUpReset')}</button>
    </div>
  </div>;
}
