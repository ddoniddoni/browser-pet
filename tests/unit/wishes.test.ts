import { afterEach, describe, expect, it, vi } from 'vitest';
import { createPetState, isPetState, type PetState } from '../../shared/contracts/state';
import { countWish, localDay, validWishDiary, viewWishes, wishesFor, wishKinds, wishNews, type WishKind } from '../../shared/contracts/wishes';
import { projectCompanion } from '../../shared/contracts/companions';
import type { Mutation } from '../../shared/contracts/commands';
import { createStateWriter } from '../../shared/storage/writer';

const noon = new Date(2026, 11, 15, 12).getTime();
const dayMs = 86_400_000;
afterEach(() => { vi.useRealTimers(); });

// 오늘 소원에 원하는 종류가 들어가는 생성 시각을 찾아 테스트를 날짜와 무관하게 만든다.
function profileWith(kinds: WishKind[], at = noon): PetState {
  for (let createdAt = 1; createdAt < 500; createdAt++) {
    const picked = wishesFor(localDay(at), createdAt).map(w => w.kind);
    if (kinds.every(kind => picked.includes(kind))) {
      const state = createPetState(createdAt);
      return { ...state, pet: { ...state.pet, createdAt } };
    }
  }
  throw new Error('no profile');
}

function grantAll(state: PetState, actor: 'nurung' | 'kkogit', at: number) {
  let next = state;
  for (const { wish } of viewWishes(state, at).wishes)
    for (let i = 0; i < wish.goal; i++) next = countWish(next, wish.kind, actor, at).state;
  return next;
}

describe('오늘의 소원 고르기', () => {
  it('하루 세 소원은 쓰다듬기로 시작하고 서로 다르며 같은 날에는 같다', () => {
    const seen = new Set<WishKind>();
    for (let d = 0; d < 60; d++) {
      const day = localDay(noon + d * dayMs);
      const kinds = wishesFor(day, 42).map(w => w.kind);
      expect(kinds).toHaveLength(3);
      expect(kinds[0]).toBe('pet');
      expect(new Set(kinds).size).toBe(3);
      expect(wishesFor(day, 42).map(w => w.kind)).toEqual(kinds);
      kinds.forEach(kind => seen.add(kind));
    }
    expect([...seen].sort()).toEqual([...wishKinds].sort());
  });
});

describe('소원 세기와 보상', () => {
  it('목표까지만 세고 오늘 소원이 아닌 행동은 세지 않는다', () => {
    const state = profileWith(['feed']);
    const missing = wishKinds.find(kind => !viewWishes(state, noon).wishes.some(w => w.wish.kind === kind))!;
    expect(countWish(state, missing, 'nurung', noon).state).toBe(state);
    let next = state;
    for (let i = 0; i < 5; i++) next = countWish(next, 'pet', 'nurung', noon).state;
    expect(next.wishes?.counts.pet).toBe(3);
    expect(viewWishes(next, noon).wishes[0]).toMatchObject({ count: 3, done: true });
  });
  it('세 소원을 다 채우면 마지막에 함께한 친구만 보너스를 받고 연속 기록이 시작된다', () => {
    const state = profileWith([]);
    const before = projectCompanion(state, 'kkogit').care.xp;
    const done = grantAll(state, 'kkogit', noon);
    expect(projectCompanion(done, 'kkogit').care.xp).toBe(before + 10);
    expect(done.care.xp).toBe(state.care.xp);
    expect(viewWishes(done, noon)).toMatchObject({ allDone: true, streak: 1 });
    // 모자 뽑기권도 한 장 받는다. 처음 받은 한 장에 더해진다.
    expect(done.hats?.tickets).toBe(2);
    // 다 이룬 뒤에는 더 세지 않는다.
    expect(countWish(done, 'pet', 'nurung', noon).state).toBe(done);
  });
  it('어제 이어진 연속 기록은 늘리고, 하루를 건너뛰면 다시 1일부터 센다. 7일째는 두 배다', () => {
    const state = profileWith([]);
    const yesterday = localDay(noon - dayMs), longAgo = localDay(noon - 2 * dayMs);
    const kept = grantAll({ ...state, wishes: { day: yesterday, counts: {}, streak: 6, streakDay: yesterday } }, 'nurung', noon);
    expect(kept.wishes).toMatchObject({ streak: 7, streakDay: localDay(noon) });
    expect(kept.care.xp).toBe(state.care.xp + 20);
    const broken = { ...state, wishes: { day: longAgo, counts: {}, streak: 9, streakDay: longAgo } };
    expect(viewWishes(broken, noon).streak).toBe(0);
    expect(grantAll(broken, 'nurung', noon).wishes?.streak).toBe(1);
  });
  it('저장 전후를 비교해 이룬 소원과 보너스를 알려 준다', () => {
    const state = profileWith([]);
    let almost = state;
    const [first, ...rest] = viewWishes(state, noon).wishes;
    for (const { wish } of rest) for (let i = 0; i < wish.goal; i++) almost = countWish(almost, wish.kind, 'nurung', noon).state;
    for (let i = 0; i < first!.wish.goal - 1; i++) almost = countWish(almost, 'pet', 'nurung', noon).state;
    const after = countWish(almost, 'pet', 'nurung', noon).state;
    expect(wishNews(almost, after, noon)).toEqual({ fulfilled: [first!.wish], bonus: 10, streak: 1 });
    expect(wishNews(after, after, noon)).toBeUndefined();
  });
  it('저장 형식을 검사한다', () => {
    const day = localDay(noon);
    expect(validWishDiary({ day, counts: { pet: 3, walk: 1 }, streak: 2, streakDay: day })).toBe(true);
    expect(validWishDiary({ day, counts: { pet: 4 }, streak: 0 })).toBe(false);
    expect(validWishDiary({ day, counts: { nap: 1 }, streak: 0 })).toBe(false);
    expect(validWishDiary({ day: '2026-1-1', counts: {}, streak: 0 })).toBe(false);
    expect(validWishDiary({ day, counts: {}, streak: 0, extra: 1 })).toBe(false);
    expect(isPetState({ ...createPetState(), wishes: { day, counts: { pet: 1 }, streak: 0 } })).toBe(true);
  });
});

describe('Background가 소원을 센다', () => {
  function writer(state: PetState) {
    let saved = state;
    const run = createStateWriter({ read: async () => structuredClone(saved), write: async next => {
      expect(isPetState(next)).toBe(true); saved = structuredClone(next);
    } });
    const care = (type: 'CARE_PET' | 'CARE_FEED') => run({ type, expectedPetId: saved.pet.id, requestId: crypto.randomUUID(),
      payload: { speciesId: saved.pet.speciesId } } as Mutation);
    return { care, read: () => saved };
  }
  it('보상이 지급된 돌봄만 세고, 마지막 소원을 채우면 보너스를 더한다', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(noon);
    const state = profileWith(['feed']);
    const p = writer(state);
    expect(await p.care('CARE_PET')).toMatchObject({ careReward: 'granted' });
    expect(await p.care('CARE_PET')).toMatchObject({ careReward: 'waiting' });
    expect(p.read().wishes?.counts).toEqual({ pet: 1 });
    expect(await p.care('CARE_FEED')).toMatchObject({ careReward: 'granted' });
    expect(p.read().wishes?.counts).toEqual({ pet: 1, feed: 1 });

    const other = viewWishes(state, noon).wishes.find(w => w.wish.kind !== 'pet' && w.wish.kind !== 'feed')!.wish;
    const ready = writer({ ...state, wishes: { day: localDay(noon), counts: { pet: 2, feed: 2, [other.kind]: other.goal }, streak: 0 } });
    const xp = ready.read().care.xp;
    await ready.care('CARE_PET');
    expect(ready.read().care.xp).toBe(xp + 2 + 10);
    expect(viewWishes(ready.read(), noon)).toMatchObject({ allDone: true, streak: 1 });
  });
});
