import { afterEach, describe, expect, it, vi } from 'vitest';
import { envelope, parseCommand, type Mutation } from '../../shared/contracts/commands';
import { createPetState, isPetState, type PetState } from '../../shared/contracts/state';
import { pickPlace, placeIds, startAdventure, validAdventure, validSouvenirs } from '../../shared/contracts/adventure';
import { projectCompanion } from '../../shared/contracts/companions';
import { createStateWriter } from '../../shared/storage/writer';

const minute = 60_000;
afterEach(() => { vi.useRealTimers(); });

describe('모험 규칙', () => {
  it('여행 길이와 도착 시각이 맞는 모험만 저장한다', () => {
    const trip = startAdventure('nurung', 'short', 1000, 'seed', undefined);
    expect(trip.endsAt - trip.startedAt).toBe(30 * minute);
    expect(validAdventure(trip)).toBe(true);
    expect(validAdventure({ ...trip, endsAt: trip.endsAt + 1 })).toBe(false);
    expect(validAdventure({ ...trip, place: 'moon' })).toBe(false);
    expect(validSouvenirs({ forest: 2 })).toBe(true);
    expect(validSouvenirs({ forest: 0 })).toBe(false);
    expect(isPetState({ ...createPetState(), adventure: trip, souvenirs: { seaside: 1 } })).toBe(true);
  });
  it('같은 요청은 같은 곳으로 가고, 아직 못 받은 기념품이 있는 곳을 더 자주 고른다', () => {
    expect(pickPlace('abc', undefined)).toBe(pickPlace('abc', undefined));
    const owned = Object.fromEntries(placeIds.slice(1).map(id => [id, 1]));
    const fresh = Array.from({ length: 200 }, (_, i) => pickPlace('seed-' + i, owned)).filter(id => id === placeIds[0]).length;
    expect(fresh).toBeGreaterThan(120);
  });
  it('모험 명령은 팝업에서만 받고 형식을 검사한다', () => {
    const base = { ...envelope, requestId: 'r', expectedPetId: 'pet', type: 'ADVENTURE' };
    expect(parseCommand({ ...base, payload: { action: 'start', speciesId: 'nurung', trip: 'half' } }, 'popup')).toMatchObject({ type: 'ADVENTURE' });
    expect(parseCommand({ ...base, payload: { action: 'start', speciesId: 'nurung', trip: 'week' } }, 'popup')).toMatchObject({ code: 'VALIDATION_ERROR' });
    expect(parseCommand({ ...base, payload: { action: 'claim', extra: 1 } }, 'popup')).toMatchObject({ code: 'VALIDATION_ERROR' });
    expect(parseCommand({ ...base, payload: { action: 'claim' } }, 'content')).toMatchObject({ code: 'FORBIDDEN' });
  });
});

describe('Background의 모험 처리', () => {
  function profile() {
    let state: PetState = createPetState();
    const run = createStateWriter({ read: async () => structuredClone(state), write: async next => {
      expect(isPetState(next)).toBe(true); state = structuredClone(next);
    } });
    const send = (payload: Extract<Mutation, { type: 'ADVENTURE' }>['payload']) =>
      run({ type: 'ADVENTURE', expectedPetId: state.pet.id, requestId: crypto.randomUUID(), payload } as Mutation);
    return { send, read: () => state };
  }

  it('한 번에 한 친구만 떠나고, 돌아오기 전에는 기념품을 받을 수 없다', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(1_000_000);
    const p = profile();
    expect(await p.send({ action: 'start', speciesId: 'kkogit', trip: 'short' })).toMatchObject({ ok: true });
    expect(await p.send({ action: 'start', speciesId: 'nurung', trip: 'short' })).toMatchObject({ ok: false, code: 'CONFLICT' });
    expect(await p.send({ action: 'claim' })).toMatchObject({ ok: false, code: 'CONFLICT' });
    const place = p.read().adventure!.place;
    const xp = projectCompanion(p.read(), 'kkogit').care.xp;
    const selected = p.read().care.xp;
    vi.setSystemTime(1_000_000 + 30 * minute);
    expect(await p.send({ action: 'claim' })).toMatchObject({ ok: true });
    expect(p.read().adventure).toBeUndefined();
    expect(p.read().souvenirs).toEqual({ [place]: 1 });
    // 모험을 다녀온 친구만 경험치를 받는다.
    expect(projectCompanion(p.read(), 'kkogit').care.xp).toBe(xp + 3);
    expect(p.read().care.xp).toBe(selected);
    // 돌아온 친구를 맞이하면 모자 뽑기권을 한 장 받는다.
    expect(p.read().hats?.tickets).toBe(2);
  });
  it('일찍 불러오면 기념품과 경험치 없이 모험을 끝낸다', async () => {
    const p = profile();
    await p.send({ action: 'start', speciesId: p.read().pet.speciesId as 'nurung', trip: 'night' });
    const xp = p.read().care.xp;
    expect(await p.send({ action: 'recall' })).toMatchObject({ ok: true });
    expect(p.read().adventure).toBeUndefined();
    expect(p.read().souvenirs).toBeUndefined();
    expect(p.read().hats).toBeUndefined();
    expect(p.read().care.xp).toBe(xp);
    expect(await p.send({ action: 'recall' })).toMatchObject({ ok: false, code: 'CONFLICT' });
  });
});
