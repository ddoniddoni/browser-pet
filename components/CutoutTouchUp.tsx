import { useEffect, useState } from 'react';
import { maxErasePoints, type ErasePoint, type ImageLook } from '../shared/contracts/image-pet';
import { makeSticker } from '../shared/images/sticker';
import { t } from '../shared/i18n';
import { PointPad } from './PointPad';

// 자동 제거가 남긴 배경을 눌러서 지운다. 좌표를 단순하게 유지하려고 입체 효과와 여백 자르기 없이 보여 준다.
export function CutoutTouchUp({ image, look, onChange, disabled }: {
  image: string; look: ImageLook; onChange: (next: ImageLook) => void; disabled: boolean;
}) {
  const [face, setFace] = useState<HTMLCanvasElement>();
  const { tolerance, erase } = look;
  const points = erase ?? [];
  const full = points.length >= maxErasePoints;

  useEffect(() => {
    let live = true;
    void makeSticker(image, { cutout: true, relief: false, ...(tolerance && { tolerance }), ...(erase && { erase }) })
      .then(sticker => { if (live) setFace(sticker.face); }, () => { if (live) setFace(undefined); });
    return () => { live = false; };
  }, [image, tolerance, erase]);

  function add(point: ErasePoint) {
    if (full || !face) return;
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
  return <div className="touch-up">
    <p className="touch-up-hint">{t('imageTouchUpHint')}</p>
    <PointPad face={face} points={points} mark="ring" label={t('imageTouchUpCanvas')} disabled={disabled} onPick={add} />
    <div className="touch-up-actions">
      <span aria-live="polite">{points.length} / {maxErasePoints}</span>
      <button type="button" disabled={!points.length} onClick={() => keep(points.slice(0, -1))}>{t('imageTouchUpUndo')}</button>
      <button type="button" disabled={!points.length} onClick={() => keep([])}>{t('imageTouchUpReset')}</button>
    </div>
  </div>;
}
