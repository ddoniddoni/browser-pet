import { describe, expect, it } from 'vitest';
import { nextPaw, noteBeat, noteCycleMs, noteLines, noteText, noteWindowMs, pawStride } from '../../features/pet/core/mischief';
import { createPetState, isPetState, isSettingsPatch } from '../../shared/contracts/state';

describe('장난 모드 쪽지 차례', () => {
  const created = 1_000_000;
  it('처음 3분 뒤부터 10분마다 20초 동안만 쪽지를 놓을 수 있다', () => {
    expect(noteBeat(created, created)).toMatchObject({ index: -1, active: false, nextAt: created + 180_000 });
    const first = created + 180_000;
    expect(noteBeat(created, first)).toEqual({ index: 0, at: first, active: true, nextAt: first + noteWindowMs });
    expect(noteBeat(created, first + noteWindowMs)).toMatchObject({ index: 0, active: false, nextAt: first + noteCycleMs });
    expect(noteBeat(created, first + noteCycleMs * 3 + 5)).toMatchObject({ index: 3, active: true });
  });
  it('쪽지 문구는 차례마다 돌아가며 고른다', () => {
    expect(noteText(0)).toBe(noteLines[0]);
    expect(noteText(noteLines.length + 2)).toBe(noteLines[2]);
  });
});

describe('발자국 간격', () => {
  it('보폭만큼 움직여야 다음 발자국을 찍고 좌우로 비켜 찍는다', () => {
    const size = 64, stride = pawStride(size);
    expect(nextPaw(undefined, { x: 0, y: 0 }, size, 1)).toEqual({ anchor: { x: 0, y: 0 } });
    expect(nextPaw({ x: 0, y: 0 }, { x: stride - 1, y: 0 }, size, 1)).toBeNull();
    const left = nextPaw({ x: 0, y: 0 }, { x: stride, y: 0 }, size, 1)!.paw!;
    const right = nextPaw({ x: 0, y: 0 }, { x: stride, y: 0 }, size, -1)!.paw!;
    expect(left.angle).toBeCloseTo(90);
    expect(left.y).toBeGreaterThan(0);
    expect(right.y).toBeLessThan(0);
  });
  it('순간이동처럼 멀리 건너뛰면 발자국을 잇지 않고 새로 시작한다', () => {
    const step = nextPaw({ x: 0, y: 0 }, { x: 2000, y: 0 }, 64, 1);
    expect(step).toEqual({ anchor: { x: 2000, y: 0 } });
  });
});

describe('장난 모드 설정', () => {
  it('켜고 끄는 값만 저장한다', () => {
    expect(isSettingsPatch({ mischief: true })).toBe(true);
    expect(isSettingsPatch({ mischief: 'yes' })).toBe(false);
    const state = createPetState();
    expect(isPetState({ ...state, settings: { ...state.settings, mischief: true } })).toBe(true);
  });
});
