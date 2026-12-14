import { afterEach, describe, expect, it, vi } from 'vitest';
import { createPetState, isPetState, type PetState } from '../../shared/contracts/state';
import { envelope, parseCommand, type Mutation } from '../../shared/contracts/commands';
import { createStateWriter } from '../../shared/storage/writer';
import { harvest, isUnlocked, plant, validGarden, viewPot, water } from '../../shared/contracts/garden';
import { writeDiary } from '../../shared/contracts/diary';

const noon = new Date(2026, 11, 15, 12).getTime();
const dayMs = 86_400_000;
afterEach(() => { vi.useRealTimers(); });

describe('창가 화분', () => {
  it('시간이 지나면 자라고, 하루 한 번 물을 주면 하루만큼 더 자란다', () => {
    const state = plant(createPetState(), 'daisy', noon)!;
    expect(viewPot(state.garden!.pot!, noon)).toMatchObject({ stage: 0, progress: 0, bloomed: false });
    const watered = water(state, noon + 1000)!;
    expect(watered.garden!.pot!.watered).toEqual(['2026-12-15']);
    expect(water(watered, noon + 2000)).toBeUndefined();
    expect(viewPot(watered.garden!.pot!, noon + 1000)).toMatchObject({ stage: 1, wateredToday: true });
    const twice = water(watered, noon + dayMs)!;
    // 데이지는 3일치: 하루 지나고 물 두 번이면 다 자란다.
    expect(viewPot(twice.garden!.pot!, noon + dayMs)).toMatchObject({ stage: 4, bloomed: true });
    expect(water(twice, noon + 2 * dayMs)).toBeUndefined();
    // 물을 주지 않아도 3일이 지나면 핀다. 시계가 거꾸로 가도 줄지 않는다.
    expect(viewPot(state.garden!.pot!, noon + 3 * dayMs).bloomed).toBe(true);
    expect(viewPot(state.garden!.pot!, noon - dayMs).progress).toBe(0);
    expect(isPetState(twice)).toBe(true);
  });
  it('다 핀 것만 거두고, 거둔 수만큼 새 씨앗이 열린다', () => {
    let state: PetState = plant(createPetState(), 'daisy', noon)!;
    expect(plant(state, 'daisy', noon)).toBeUndefined();
    expect(plant(createPetState(), 'strawberry', noon)).toBeUndefined();
    expect(harvest(state, noon + dayMs)).toBeUndefined();
    const done = harvest(state, noon + 3 * dayMs)!;
    expect(done).toMatchObject({ kind: 'daisy', tickets: 1 });
    state = done.state;
    expect(state.garden).toEqual({ harvests: { daisy: 1 } });
    expect(state.hats?.tickets).toBe(2);
    expect(isUnlocked(state.garden, 'strawberry')).toBe(true);
    expect(isUnlocked(state.garden, 'sunflower')).toBe(false);
    expect(isPetState(state)).toBe(true);
  });
  it('화분 형식을 검사한다', () => {
    expect(validGarden({})).toBe(false);
    expect(validGarden({ pot: { kind: 'cactus', plantedAt: 1, watered: [] } })).toBe(false);
    expect(validGarden({ pot: { kind: 'daisy', plantedAt: 1, watered: ['2026-12-16', '2026-12-15'] } })).toBe(false);
    expect(validGarden({ pot: { kind: 'daisy', plantedAt: 1, watered: ['2026-12-1', '2026-12-2', '2026-12-3', '2026-12-4'] } })).toBe(false);
    expect(validGarden({ harvests: { daisy: 0 } })).toBe(false);
    expect(validGarden({ harvests: { daisy: 2 }, pot: { kind: 'sunflower', plantedAt: 1, watered: ['2026-12-15'] } })).toBe(true);
  });
  it('심고 물 주고 거둔 일을 일기에 적는다', () => {
    const empty = createPetState();
    const sown = plant(empty, 'daisy', noon)!;
    let after = writeDiary(empty, sown, {}, noon);
    const wet = water(after, noon)!;
    after = writeDiary(after, wet, {}, noon);
    const reaped = harvest(after, noon + 3 * dayMs)!.state;
    const last = writeDiary(after, reaped, {}, noon + 3 * dayMs);
    expect(after.diary![0]).toMatchObject({ sowed: 'daisy', watered: true });
    expect(last.diary!.at(-1)).toMatchObject({ blooms: ['daisy'] });
    expect(isPetState(last)).toBe(true);
  });
  it('화분 명령은 팝업에서만 받고 Background가 처리한다', async () => {
    const base = { ...envelope, requestId: 'r', expectedPetId: 'pet', type: 'GARDEN' };
    expect(parseCommand({ ...base, payload: { action: 'plant', kind: 'daisy' } }, 'popup')).toMatchObject({ type: 'GARDEN' });
    expect(parseCommand({ ...base, payload: { action: 'plant', kind: 'rose' } }, 'popup')).toMatchObject({ code: 'VALIDATION_ERROR' });
    expect(parseCommand({ ...base, payload: { action: 'water', kind: 'daisy' } }, 'popup')).toMatchObject({ code: 'VALIDATION_ERROR' });
    expect(parseCommand({ ...base, payload: { action: 'water' } }, 'content')).toMatchObject({ code: 'FORBIDDEN' });

    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(noon);
    let saved: PetState = createPetState();
    const run = createStateWriter({ read: async () => structuredClone(saved), write: async next => {
      expect(isPetState(next)).toBe(true); saved = structuredClone(next);
    } });
    const send = (payload: Extract<Mutation, { type: 'GARDEN' }>['payload']) =>
      run({ type: 'GARDEN', expectedPetId: saved.pet.id, requestId: crypto.randomUUID(), payload } as Mutation);
    expect(await send({ action: 'water' })).toMatchObject({ ok: false, code: 'CONFLICT' });
    expect(await send({ action: 'plant', kind: 'daisy' })).toMatchObject({ ok: true });
    expect(await send({ action: 'water' })).toMatchObject({ ok: true });
    expect(await send({ action: 'harvest' })).toMatchObject({ ok: false, code: 'CONFLICT' });
    vi.setSystemTime(noon + 2 * dayMs);
    expect(await send({ action: 'harvest' })).toMatchObject({ ok: true });
    expect(saved.garden).toEqual({ harvests: { daisy: 1 } });
    expect(saved.diary!.map(page => page.day)).toEqual(['2026-12-15', '2026-12-17']);
  });
});
