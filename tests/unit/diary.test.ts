import { afterEach, describe, expect, it, vi } from 'vitest';
import { createPetState, isPetState, type PetState } from '../../shared/contracts/state';
import type { Mutation } from '../../shared/contracts/commands';
import { createStateWriter } from '../../shared/storage/writer';
import { diaryDays, diaryFriends, diaryMood, validDiary, writeDiary, type DiaryDay } from '../../shared/contracts/diary';
import { localDay } from '../../shared/contracts/wishes';
import { addCompanionXp } from '../../shared/contracts/companions';

const noon = new Date(2026, 11, 15, 12).getTime();
const dayMs = 86_400_000;
afterEach(() => { vi.useRealTimers(); });

describe('일기 규칙', () => {
  it('돌봄 횟수, 모험 귀환, 뽑은 모자, 레벨업을 오늘 장에 적는다', () => {
    const before = createPetState();
    let after = writeDiary(before, before, { wish: 'pet', actor: 'kkogit' }, noon);
    after = writeDiary(after, after, { wish: 'pet', actor: 'kkogit' }, noon);
    after = writeDiary(after, after, { wish: 'feed', actor: 'nurung' }, noon);
    const trip = { id: 'pongdang' as const, trip: 'short' as const, place: 'seaside' as const, startedAt: 0, endsAt: 1 };
    const away = { ...after, adventure: trip };
    after = writeDiary(away, { ...after, souvenirs: { seaside: 1 } }, {}, noon);
    after = writeDiary(after, { ...after, hats: { tickets: 0, spares: 0, owned: { crown: 1 } } }, {}, noon);
    after = writeDiary(after, addCompanionXp(after, 'kkogit', 30), {}, noon);
    expect(after.diary).toEqual([{
      day: localDay(noon), acts: { kkogit: { pet: 2 }, nurung: { feed: 1 } },
      trips: [{ id: 'pongdang', place: 'seaside' }], hats: ['crown'], levels: [{ id: 'kkogit', level: 3 }],
    }]);
    expect(validDiary(after.diary)).toBe(true);
    const day = localDay(noon);
    const done = writeDiary(after, { ...after, wishes: { day, counts: {}, streak: 4, streakDay: day } }, {}, noon);
    expect(done.diary![0]!.wishes).toBe(4);
    expect(isPetState(after)).toBe(true);
    expect(diaryFriends(after, after.diary![0]!)).toEqual(['kkogit', 'nurung', 'pongdang']);
    expect(diaryMood(after.diary![0]!)).toBe('busy');
  });
  it('적을 일이 없으면 상태를 그대로 두고, 날이 바뀌면 새 장을 쓰고 30장까지만 남긴다', () => {
    const state = createPetState();
    expect(writeDiary(state, state, {}, noon)).toBe(state);
    const old: DiaryDay[] = Array.from({ length: diaryDays }, (_, i) => ({ day: localDay(noon - (diaryDays - i) * dayMs), wishes: 1 }));
    const next = writeDiary(state, { ...state, diary: old }, { wish: 'play', actor: 'nurung' }, noon);
    expect(next.diary).toHaveLength(diaryDays);
    expect(next.diary!.at(-1)).toEqual({ day: localDay(noon), acts: { nurung: { play: 1 } } });
    expect(next.diary![0]!.day).toBe(old[1]!.day);
  });
  it('기기 시계가 거꾸로 가도 날짜 순서를 지키고 같은 날 장에 이어 쓴다', () => {
    const state = createPetState();
    const later = writeDiary(state, state, { wish: 'pet', actor: 'nurung' }, noon + 2 * dayMs);
    const back = writeDiary(later, later, { wish: 'feed', actor: 'nurung' }, noon);
    expect(back.diary!.map(page => page.day)).toEqual([localDay(noon), localDay(noon + 2 * dayMs)]);
    expect(validDiary(back.diary)).toBe(true);
    const again = writeDiary(back, back, { wish: 'feed', actor: 'nurung' }, noon);
    expect(again.diary![0]!.acts).toEqual({ nurung: { feed: 2 } });
  });
  it('일기 형식을 검사한다', () => {
    const day = localDay(noon);
    expect(validDiary([{ day }])).toBe(false);
    expect(validDiary([{ day, wishes: 0 }])).toBe(false);
    expect(validDiary([{ day, acts: { kkogit: {} } }])).toBe(false);
    expect(validDiary([{ day, acts: { kkogit: { nap: 1 } } }])).toBe(false);
    expect(validDiary([{ day, hats: ['cape'] }])).toBe(false);
    expect(validDiary([{ day, levels: [{ id: 'kkogit', level: 9 }] }])).toBe(false);
    expect(validDiary([{ day, wishes: 2, mood: 'x' }])).toBe(false);
    expect(validDiary([{ day, wishes: 1 }, { day, wishes: 2 }])).toBe(false);
    expect(validDiary([{ day: localDay(noon - dayMs), wishes: 1 }, { day, hats: ['acorn'] }])).toBe(true);
  });
});

describe('Background의 일기 쓰기', () => {
  it('보상이 지급된 돌봄만 적고 소원 완료도 함께 적는다', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(noon);
    let saved: PetState = createPetState();
    const run = createStateWriter({ read: async () => structuredClone(saved), write: async next => {
      expect(isPetState(next)).toBe(true); saved = structuredClone(next);
    } });
    const care = () => run({ type: 'CARE_PET', expectedPetId: saved.pet.id, requestId: crypto.randomUUID(),
      payload: { speciesId: saved.pet.speciesId } } as Mutation);
    await care();
    await care(); // 대기시간에 걸린 쓰다듬기는 적지 않는다.
    const id = saved.pet.speciesId as 'nurung';
    expect(saved.diary).toEqual([{ day: localDay(noon), acts: { [id]: { pet: 1 } } }]);
    await run({ type: 'HAT', expectedPetId: saved.pet.id, requestId: 'draw-1', payload: { action: 'draw' } } as Mutation);
    expect(saved.diary![0]!.hats).toHaveLength(1);
  });
});
