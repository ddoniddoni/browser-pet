import { afterEach, describe, expect, it, vi } from 'vitest';
import { createPetState, isPetState, type PetState } from '../../shared/contracts/state';
import type { Mutation } from '../../shared/contracts/commands';
import { createStateWriter } from '../../shared/storage/writer';
import { awardBadges, badgeIds, badgeText, newBadges, progressOf } from '../../shared/contracts/badges';
import { hatIds, hats } from '../../shared/contracts/hats';

const noon = new Date(2026, 11, 15, 12).getTime();
afterEach(() => { vi.useRealTimers(); });

describe('업적 배지', () => {
  it('보상이 지급된 행동만 평생 횟수로 세고, 채운 배지를 받은 시각과 함께 붙인다', () => {
    const fresh = createPetState();
    // 바뀐 것이 없으면 같은 상태를 돌려준다.
    expect(awardBadges(fresh, undefined, noon)).toBe(fresh);
    const once = awardBadges(fresh, 'pet', noon);
    expect(once.stats).toEqual({ pet: 1 });
    expect(once.badges).toEqual({ firstPet: noon });
    expect(newBadges(fresh, once)).toEqual(['firstPet']);
    expect(badgeText(newBadges(fresh, once))).not.toBe('');
    // 이미 받은 배지는 시각이 바뀌지 않는다.
    const twice = awardBadges(once, 'pet', noon + 1000);
    expect(twice.stats).toEqual({ pet: 2 });
    expect(twice.badges).toEqual({ firstPet: noon });
    expect(newBadges(once, twice)).toEqual([]);
    expect(badgeText([])).toBe('');
    expect(isPetState(twice)).toBe(true);
  });

  it('바탕 기록이 줄어도 한 번 받은 배지는 남는다', () => {
    const state: PetState = { ...createPetState(), diary: Array.from({ length: 7 }, (_, i) => ({ day: `2026-12-0${i + 1}`, wishes: 1 })) };
    const earned = awardBadges(state, undefined, noon);
    expect(earned.badges).toEqual({ diarist: noon });
    expect(isPetState(earned)).toBe(true);
    const trimmed = awardBadges({ ...earned, diary: [{ day: '2026-12-15', wishes: 1 }] }, undefined, noon + 1);
    expect(trimmed.badges).toEqual({ diarist: noon });
    expect(progressOf(trimmed, 'diarist')).toBe(1);
  });

  it('모자, 화분, 모험 기록에서 배지를 읽는다', () => {
    const legendary = hatIds.find(id => hats[id].rarity === 'legendary')!;
    const base = createPetState();
    const state: PetState = {
      ...base,
      hats: { tickets: 0, spares: 0, owned: { [legendary]: 1 } },
      garden: { harvests: { daisy: 2, sunflower: 1 } },
      souvenirs: { forest: 1 },
    } as PetState;
    const earned = awardBadges(state, undefined, noon);
    expect(Object.keys(earned.badges!).sort()).toEqual(['firstHat', 'firstTrip', 'greenThumb', 'legend']);
    expect(progressOf(earned, 'florist')).toBe(2);
    expect(progressOf(earned, 'hatCollector')).toBe(1);
    expect(progressOf(base, 'topLevel')).toBe(1);
    // 진행도는 목표를 넘지 않는다.
    expect(progressOf({ ...base, stats: { pet: 500 } }, 'petMaster')).toBe(100);
    expect(isPetState(earned)).toBe(true);
  });

  it('잘못된 횟수와 모르는 배지는 저장 상태로 받지 않는다', () => {
    const base = createPetState();
    expect(isPetState({ ...base, stats: { pet: 3 }, badges: { firstPet: noon } })).toBe(true);
    expect(isPetState({ ...base, stats: {} })).toBe(false);
    expect(isPetState({ ...base, stats: { pet: 0 } })).toBe(false);
    expect(isPetState({ ...base, stats: { nap: 1 } })).toBe(false);
    expect(isPetState({ ...base, badges: {} })).toBe(false);
    expect(isPetState({ ...base, badges: { goldStar: noon } })).toBe(false);
    expect(isPetState({ ...base, badges: { firstPet: -1 } })).toBe(false);
    expect(badgeIds).toHaveLength(18);
  });
});

describe('Background의 배지 지급', () => {
  it('쓰다듬기 보상이 지급되면 첫 배지를 받고, 대기시간에 걸린 쓰다듬기는 세지 않는다', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(noon);
    let saved: PetState = createPetState();
    const run = createStateWriter({ read: async () => structuredClone(saved), write: async next => {
      expect(isPetState(next)).toBe(true); saved = structuredClone(next);
    } });
    const care = () => run({ type: 'CARE_PET', expectedPetId: saved.pet.id, requestId: crypto.randomUUID(),
      payload: { speciesId: saved.pet.speciesId } } as Mutation);
    await care();
    await care();
    expect(saved.stats).toEqual({ pet: 1 });
    expect(saved.badges).toEqual({ firstPet: noon });
    await run({ type: 'HAT', expectedPetId: saved.pet.id, requestId: 'draw-1', payload: { action: 'draw' } } as Mutation);
    expect(saved.badges).toMatchObject({ firstPet: noon, firstHat: noon });
  });
});
