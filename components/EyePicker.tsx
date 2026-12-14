import { useEffect, useState } from 'react';
import { defaultEyeSize, maxEyes, maxEyeSize, minEyeSize, type ErasePoint, type ImageLook } from '../shared/contracts/image-pet';
import { makeSticker } from '../shared/images/sticker';
import { t } from '../shared/i18n';
import { PointPad } from './PointPad';

// 사용자가 찍은 두 눈 위에 눈꺼풀을 그려 깜빡이게 한다. 배경 제거 결과를 보여 줘 위치를 찾기 쉽게 한다.
export function EyePicker({ image, look, onChange, disabled }: {
  image: string; look: ImageLook; onChange: (next: ImageLook) => void; disabled: boolean;
}) {
  const [face, setFace] = useState<HTMLCanvasElement>();
  const { cutout, tolerance, erase } = look;
  const eyes = look.eyes ?? [];
  const size = look.eyeSize ?? defaultEyeSize;

  useEffect(() => {
    let live = true;
    void makeSticker(image, { cutout, relief: false, ...(tolerance && { tolerance }), ...(erase && { erase }) })
      .then(sticker => { if (live) setFace(sticker.face); }, () => { if (live) setFace(undefined); });
    return () => { live = false; };
  }, [image, cutout, tolerance, erase]);

  function keep(rest: ErasePoint[]) {
    const next = { ...look };
    if (rest.length) next.eyes = rest; else delete next.eyes;
    onChange(next);
  }
  return <div className="touch-up">
    <p className="touch-up-hint">{t('imageEyesHint')}</p>
    <PointPad face={face} points={eyes} mark="eye" radius={size} label={t('imageEyesCanvas')} disabled={disabled}
      onPick={point => { if (eyes.length < maxEyes) keep([...eyes, point]); }} />
    <label className="image-look-angle">{t('imageEyeSize')}
      <input type="range" min={minEyeSize} max={maxEyeSize} step="0.005" value={size} disabled={disabled} onChange={e => {
        const next = { ...look }, value = Number(e.target.value);
        if (value === defaultEyeSize) delete next.eyeSize; else next.eyeSize = value;
        onChange(next);
      }} /></label>
    <div className="touch-up-actions">
      <span aria-live="polite">{eyes.length} / {maxEyes}</span>
      <button type="button" disabled={!eyes.length} onClick={() => keep(eyes.slice(0, -1))}>{t('imageEyesUndo')}</button>
      <button type="button" disabled={!eyes.length} onClick={() => keep([])}>{t('imageEyesReset')}</button>
    </div>
  </div>;
}
