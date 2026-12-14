import { describe, expect, it } from 'vitest';
import { sameCut, sameLook, validImageLook, maxErasePoints, type ErasePoint } from '../../shared/contracts/image-pet';
import { joinBoxes, removeBackdrop, visibleBox } from '../../shared/images/sticker';

type Color = [number, number, number];
const white: Color = [255, 255, 255], red: Color = [200, 30, 30], green: Color = [40, 160, 60];
function picture(width: number, height: number, paint: (x: number, y: number) => Color) {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) data.set([...paint(x, y), 255], (y * width + x) * 4);
  return { width, height, data };
}
const alpha = (p: ReturnType<typeof picture>, x: number, y: number) => p.data[(y * p.width + x) * 4 + 3];
// 흰 배경 위의 빨간 고리. 고리 안쪽도 배경과 같은 흰색이다.
const ring = () => picture(40, 40, (x, y) => {
  const outer = x >= 10 && x < 30 && y >= 10 && y < 30, inner = x >= 16 && x < 24 && y >= 16 && y < 24;
  return outer && !inner ? red : white;
});

describe('이미지 펫 배경 제거', () => {
  it('바깥 배경만 지우고 누른 자리의 닫힌 배경을 추가로 지운다', () => {
    const auto = ring();
    expect(removeBackdrop(auto)).toBe('removed');
    expect([alpha(auto, 2, 2), alpha(auto, 12, 12), alpha(auto, 20, 20)]).toEqual([0, 255, 255]);
    const touched = ring();
    expect(removeBackdrop(touched, undefined, [[0.5, 0.5]])).toBe('removed');
    expect([alpha(touched, 2, 2), alpha(touched, 12, 12), alpha(touched, 20, 20), alpha(touched, 16, 23)]).toEqual([0, 255, 0, 0]);
  });
  it('색이 다른 두 번째 배경을 경계선까지 지운다', () => {
    const scene = () => picture(40, 40, (x, y) => y >= 34 ? green : x >= 15 && x < 25 && y >= 10 && y < 34 ? red : white);
    const auto = scene();
    removeBackdrop(auto);
    expect([alpha(auto, 5, 5), alpha(auto, 5, 34), alpha(auto, 20, 20)]).toEqual([0, 255, 255]);
    const touched = scene();
    removeBackdrop(touched, undefined, [[0.1, 0.95]]);
    for (let x = 0; x < 40; x++) for (let y = 34; y < 40; y++) expect(alpha(touched, x, y)).toBe(0);
    expect(alpha(touched, 20, 20)).toBe(255);
  });
  it('세기를 올리면 얼룩진 배경까지 지운다', () => {
    const scene = () => picture(40, 40, (x, y) => x >= 15 && x < 25 && y >= 15 && y < 25 ? red : (x + y) % 9 === 0 && x > 2 && x < 37 && y > 2 && y < 37 ? [195, 195, 195] : white);
    const gentle = scene(), strong = scene();
    removeBackdrop(gentle);
    removeBackdrop(strong, 64);
    expect([alpha(gentle, 9, 9), alpha(strong, 9, 9), alpha(strong, 20, 20)]).toEqual([255, 0, 255]);
  });
  it('배경색을 못 찾아도 누른 자리는 지우고 전부 지우려는 요청은 되돌린다', () => {
    const quarters = () => picture(40, 40, (x, y) => x < 20 ? (y < 20 ? white : red) : (y < 20 ? green : [20, 20, 120]));
    const plain = quarters();
    expect(removeBackdrop(plain)).toBe('uncertain');
    expect(plain.data.every((value, i) => i % 4 !== 3 || value === 255)).toBe(true);
    const touched = quarters();
    expect(removeBackdrop(touched, undefined, [[0.1, 0.1]])).toBe('removed');
    expect([alpha(touched, 5, 5), alpha(touched, 5, 30), alpha(touched, 30, 5)]).toEqual([0, 255, 255]);
    const flat = picture(20, 20, () => white);
    expect(removeBackdrop(flat, undefined, [[0.5, 0.5]])).toBe('uncertain');
    expect(alpha(flat, 10, 10)).toBe(255);
  });
  it('보이는 영역만 감싸고 여러 프레임의 영역을 합친다', () => {
    const cut = ring();
    removeBackdrop(cut);
    expect(visibleBox(cut)).toEqual({ x: 10, y: 10, width: 20, height: 20 });
    expect(visibleBox({ width: 2, height: 2, data: new Uint8ClampedArray(16) })).toBeUndefined();
    expect(joinBoxes([{ x: 4, y: 6, width: 10, height: 10 }, undefined, { x: 8, y: 2, width: 10, height: 6 }])).toEqual({ x: 4, y: 2, width: 14, height: 14 });
    expect(joinBoxes([undefined])).toBeUndefined();
  });
});

describe('이미지 펫 모습 설정', () => {
  it('세기, 지울 자리와 여백 자르기의 범위를 검증한다', () => {
    const base = { cutout: true, relief: false };
    const many = Array.from({ length: maxErasePoints + 1 }, (): ErasePoint => [0.5, 0.5]);
    for (const valid of [base, { ...base, faces: 'left' }, { ...base, tolerance: 60, erase: [[0, 1], [0.25, 0.5]], trim: true }, { ...base, erase: many.slice(1) }])
      expect(validImageLook(valid)).toBe(true);
    for (const invalid of [{ ...base, tolerance: 4 }, { ...base, tolerance: 40.5 }, { ...base, tolerance: 200 }, { ...base, erase: [] }, { ...base, erase: many },
      { ...base, erase: [[0.5, 1.2]] }, { ...base, erase: [[0.5]] }, { ...base, erase: [[NaN, 0]] }, { ...base, trim: false }, { ...base, extra: 1 }, { cutout: true }])
      expect(validImageLook(invalid)).toBe(false);
  });
  it('픽셀이 달라지는 변경과 방향만 바뀐 변경을 구분한다', () => {
    const look = { cutout: true, relief: false, erase: [[0.2, 0.3]] as ErasePoint[] };
    expect(sameCut(look, { ...look, erase: [[0.2, 0.3]], tolerance: 34 })).toBe(true);
    expect(sameCut(look, { ...look, faces: 'left' })).toBe(true);
    expect(sameLook(look, { ...look, faces: 'left' })).toBe(false);
    for (const changed of [{ ...look, tolerance: 50 }, { ...look, trim: true as const }, { ...look, erase: [[0.2, 0.31]] as ErasePoint[] }, { cutout: true, relief: false }])
      expect(sameCut(look, changed)).toBe(false);
    expect(sameCut(undefined, undefined)).toBe(true);
    expect(sameCut(look, undefined)).toBe(false);
  });
});
