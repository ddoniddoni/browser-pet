import { describe, expect, it } from 'vitest';
import { ballFrame, playDuration, playLength } from '../../features/pet/core/ball-game';
import { flingTarget } from '../../features/pet/rendering/ball-aim';
import { createPetState, isPetState } from '../../shared/contracts/state';
import { envelope, parseCommand } from '../../shared/contracts/commands';

const view = { width: 600, height: 350, size: 64 };
const start = { at: 1_000, x: .25, y: .6 };
const home = { x: start.x * (view.width - view.size), y: start.y * (view.height - view.size) };
const sample = (ms: number, dog: boolean, calm = false, reduced = false) =>
  ballFrame(start, start.at + ms, view, home, dog, calm ? 'calm' : 'lively', reduced);

it('같은 공을 보고도 차분한 펫은 기다리고 활발한 펫은 먼저 쫓는다', () => {
  expect(sample(450, true, true)?.point).toEqual(home);
  expect(sample(450, true)?.point.x).toBeGreaterThan(home.x);
});
it('강아지는 공과 함께 돌아오고 고양이는 공을 남겨 두고 돌아온다', () => {
  const dog = sample(2500, true)!, cat = sample(2500, false)!;
  expect(dog.point.x).toBeCloseTo(home.x);
  expect(cat.point.x).toBeCloseTo(home.x);
  expect(Math.abs(dog.ball.x - home.x)).toBeLessThan(view.size);
  expect(cat.ball.x - home.x).toBeGreaterThan(view.size);
  expect(sample(playDuration, true)).toBeNull();
});
it('동작 줄이기는 위치가 변하지 않고 지난 장면은 다시 시작하지 않는다', () => {
  expect(sample(500, true, false, true)).toEqual(sample(2000, true, false, true));
  expect(sample(500, true, false, true)?.point).toEqual(home);
  expect(sample(-1, true)).toBeNull();
});

describe('마우스로 던진 공', () => {
  const aimed = { ...start, tx: .9, ty: .15 };
  const throwAt = (ms: number, dog = true) => ballFrame(aimed, aimed.at + ms, view, home, dog, 'lively', false);
  it('공은 놓은 방향의 자리에 떨어지고 펫은 대각선으로 쫓아간다', () => {
    const length = playLength(aimed, view, 'lively');
    expect(length).toBeGreaterThan(playDuration);
    const landed = throwAt(950, false)!;
    expect(landed.ball.x).toBeGreaterThan(view.width * .75);
    expect(landed.ball.y).toBeLessThan(view.height * .35);
    const chasing = throwAt(600)!;
    expect(chasing.point.x).toBeGreaterThan(home.x);
    expect(chasing.point.y).toBeLessThan(home.y);
    // 강아지는 공을 물고 원래 자리로 돌아온다.
    const back = throwAt(length - 50)!;
    expect(back.point.x).toBeCloseTo(home.x);
    expect(back.point.y).toBeCloseTo(home.y);
    expect(Math.abs(back.ball.x - home.x)).toBeLessThan(view.size * 1.2);
    expect(throwAt(length)).toBeNull();
  });
  it('가까이 떨어뜨리면 짧게, 멀리 던지면 길게 논다', () => {
    const near = playLength({ ...start, tx: .3, ty: .75 }, view, 'calm');
    const far = playLength({ ...start, tx: .95, ty: .05 }, view, 'calm');
    expect(far).toBeGreaterThan(near);
  });
  it('놓기 직전 빠르기만큼 더 날아가고 화면 밖으로 나가지 않는다', () => {
    const slow = flingTarget([{ x: 100, y: 100, at: 0 }, { x: 101, y: 100, at: 100 }], view, 7)!;
    expect(slow.x).toBeCloseTo(104.5);
    const fast = flingTarget([{ x: 100, y: 100, at: 0 }, { x: 300, y: 0, at: 50 }], view, 7)!;
    expect(fast).toEqual({ x: view.width - 7, y: 7 });
  });
  it('떨어질 자리는 공유 장면과 명령에서 비율로만 받는다', () => {
    const state = createPetState();
    const scene = { anchor: { kind: 'patrol' as const, x: .5, y: .5, at: 1 }, pettedAt: 0, play: { at: 2, x: .2, y: .3, tx: .8, ty: .1 } };
    expect(isPetState({ ...state, scene })).toBe(true);
    expect(isPetState({ ...state, scene: { ...scene, play: { ...scene.play, tx: 2 } } })).toBe(false);
    const message = { ...envelope, requestId: 'r', expectedPetId: 'p', type: 'SCENE_PLAY' };
    expect(parseCommand({ ...message, payload: { x: .2, y: .3, tx: .8, ty: .1 } }, 'content')).toMatchObject({ payload: { tx: .8, ty: .1 } });
    expect(parseCommand({ ...message, payload: { x: .2, y: .3, tx: .8 } }, 'content')).toMatchObject({ code: 'VALIDATION_ERROR' });
  });
});
