import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { validImageLook, sameCut } from '../../shared/contracts/image-pet';
import { readFriendCard, validFriendCard, writeFriendCard, type FriendCard } from '../../shared/images/friend-card';
import { findEyes } from '../../shared/images/sticker';
import { blinkAt } from '../../shared/images/sticker-player';
import { dayPartOf, momentOf, nextMomentAt, occasionOf, seasonOf } from '../../features/pet/core/season';
import { speechText } from '../../features/pet/core/speech';

const png = new Uint8Array(readFileSync(new URL('../../public/icon/128.png', import.meta.url)));
const image = 'data:image/png;base64,' + Buffer.from(png).toString('base64');
const card: FriendCard = {
  name: '새싹콩', image, movement: 'bounce', sizePx: 64,
  look: { cutout: true, relief: false, trim: true, eyes: [[0.4, 0.3], [0.6, 0.3]], eyeSize: 0.06 },
  accessories: { head: { kind: 'apricotBow', x: 60, y: 30, width: 30, angle: 10 } },
};

describe('친구 카드', () => {
  it('PNG 안에 설정을 넣고 그대로 읽는다', () => {
    const written = writeFriendCard(png, card);
    expect(written.length).toBeGreaterThan(png.length);
    // 카드도 여전히 PNG로 끝난다.
    expect(Buffer.from(written.subarray(-8, -4)).toString('latin1')).toBe('IEND');
    expect(readFriendCard(written)).toEqual(card);
  });
  it('설정이 빠진 그림, 다른 파일, 손상된 카드는 일반 그림으로 다룬다', () => {
    expect(readFriendCard(png)).toBeUndefined();
    expect(readFriendCard(new TextEncoder().encode('not a png at all'))).toBeUndefined();
    const broken = writeFriendCard(png, card);
    const at = png.length - 12 + 40;
    broken[at] = broken[at]! ^ 0xff;
    expect(readFriendCard(broken)).toBeUndefined();
  });
  it('이름, 크기, 걸음새와 장식의 형식을 검증한다', () => {
    expect(validFriendCard(card)).toBe(true);
    for (const invalid of [{ ...card, name: '' }, { ...card, sizePx: 48 }, { ...card, movement: 'teleport' },
      { ...card, image: 'https://example.com/a.png' }, { ...card, look: { cutout: true } }, { ...card, extra: 1 },
      { ...card, accessories: { head: { kind: 'starBandana', x: 50, y: 50, width: 40, angle: 0 } } }])
      expect(validFriendCard(invalid)).toBe(false);
  });
});

describe('사진 친구의 눈', () => {
  it('눈 위치와 크기의 범위를 검증하고 바뀌면 다시 그린다', () => {
    const look = { cutout: true, relief: false, eyes: [[0.4, 0.3]] };
    expect(validImageLook(look)).toBe(true);
    expect(validImageLook({ ...look, eyeSize: 0.08 })).toBe(true);
    for (const invalid of [{ ...look, eyes: [] }, { ...look, eyes: [[0.1, 0.1], [0.2, 0.2], [0.3, 0.3]] },
      { ...look, eyes: [[1.5, 0]] }, { ...look, eyeSize: 0.5 }, { ...look, eyeSize: '0.05' }])
      expect(validImageLook(invalid)).toBe(false);
    expect(sameCut(look as never, { ...look, eyes: [[0.41, 0.3]] } as never)).toBe(false);
    expect(sameCut(look as never, { ...look, eyeSize: 0.07 } as never)).toBe(false);
  });
  it('눈 바로 위의 피부색으로 눈꺼풀을 칠한다', () => {
    const width = 40, height = 40, data = new Uint8ClampedArray(width * height * 4);
    for (let i = 0; i < width * height; i++) data.set(i % width < 20 && Math.floor(i / width) < 19 ? [240, 200, 160, 255] : [40, 40, 40, 255], i * 4);
    const [eye] = findEyes({ width, height, data }, [[0.25, 0.5]], 0.05);
    expect(eye).toMatchObject({ x: 10, y: 20, r: 2, lid: 'rgb(240 200 160)' });
    const [fallback] = findEyes({ width, height, data: new Uint8ClampedArray(width * height * 4) }, [[0.5, 0.5]]);
    expect(fallback!.lid).toBe('rgb(233 213 192)');
  });
  it('짧게 깜빡이고 세 번에 한 번은 두 번 깜빡인다', () => {
    expect(blinkAt(0)).toEqual(['blink', 130]);
    expect(blinkAt(200)).toEqual(['open', 260]);
    expect(blinkAt(300)).toEqual(['blink', 390]);
    expect(blinkAt(500)).toEqual(['open', 4300]);
    expect(blinkAt(4300 + 200)).toEqual(['open', 8600]);
  });
});

describe('시간과 계절', () => {
  const at = (month: number, day: number, hour: number) => new Date(2026, month - 1, day, hour, 30);
  it('달과 시각으로 계절, 하루의 때와 특별한 날을 고른다', () => {
    expect([1, 3, 6, 9, 12].map(m => seasonOf(at(m, 10, 12)))).toEqual(['winter', 'spring', 'summer', 'autumn', 'winter']);
    expect([3, 8, 14, 18, 21].map(h => dayPartOf(at(5, 1, h)))).toEqual(['night', 'morning', 'day', 'evening', 'night']);
    expect([occasionOf(at(12, 24, 9)), occasionOf(at(12, 26, 9)), occasionOf(at(1, 1, 9))]).toEqual(['christmas', undefined, 'newYear']);
    expect(momentOf(at(12, 25, 22))).toEqual({ season: 'winter', part: 'night', occasion: 'christmas' });
    expect(nextMomentAt(at(5, 1, 9).getTime())).toBe(new Date(2026, 4, 1, 10, 0, 1).getTime());
  });
  it('다섯 번째 한마디는 계절과 특별한 날을 이야기하고 점심에는 점심을 묻는다', () => {
    expect(speechText(8, at(12, 15, 10).getTime())).toBe('바깥에 눈이 오나 봐. 따뜻하게 입어.');
    expect(speechText(8, at(12, 25, 10).getTime())).toBe('메리 크리스마스! 오늘은 특별한 날이야.');
    expect(speechText(8, at(4, 2, 10).getTime())).toBe('창밖에 꽃잎이 날려.');
    expect(speechText(2, at(4, 2, 12).getTime())).toBe('점심은 맛있게 먹었어?');
  });
});
