import { afterEach, describe, expect, it, vi } from 'vitest';
import { createPetState, isPetState, type PetState } from '../../shared/contracts/state';
import { envelope, parseCommand, type Mutation } from '../../shared/contracts/commands';
import { createStateWriter } from '../../shared/storage/writer';
import { fortuneFor, fortunes, maxPouches, openPouch, validNewYearPouch, viewPouch } from '../../shared/contracts/new-year';
import { momentOf, newYearSeason } from '../../features/pet/core/season';
import { rollHat } from '../../shared/contracts/hats';

const at = (y: number, m: number, d: number, h = 12) => new Date(y, m - 1, d, h).getTime();
afterEach(() => { vi.useRealTimers(); });

describe('새해 주간', () => {
  it('12월 29일부터 1월 4일까지를 다가오는 해의 주간으로 본다', () => {
    expect(newYearSeason(new Date(at(2026, 12, 28)))).toBeUndefined();
    expect(newYearSeason(new Date(at(2026, 12, 29)))).toBe(2027);
    expect(newYearSeason(new Date(at(2027, 1, 4, 23)))).toBe(2027);
    expect(newYearSeason(new Date(at(2027, 1, 5)))).toBeUndefined();
    expect(momentOf(new Date(at(2026, 12, 31, 22)))).toEqual({ season: 'winter', part: 'night', newYearWeek: true });
    expect(momentOf(new Date(at(2027, 1, 1, 9)))).toMatchObject({ occasion: 'newYear', newYearWeek: true });
  });
});

describe('새해 복주머니', () => {
  it('주간에 하루 한 번 열고, 첫째와 셋째 주머니에서 한정 모자를 준다', () => {
    let state: PetState = createPetState();
    expect(viewPouch(state, at(2026, 12, 15))).toBeUndefined();
    expect(openPouch(state, at(2026, 12, 15))).toBeUndefined();
    const first = openPouch(state, at(2026, 12, 29))!;
    expect(first.hat).toBe('sunrise');
    state = first.state;
    expect(state.newYear).toEqual({ season: 2027, days: ['2026-12-29'] });
    expect(state.hats).toMatchObject({ tickets: 2, owned: { sunrise: 1 } });
    expect(viewPouch(state, at(2026, 12, 29, 20))).toMatchObject({ opened: 1, today: true, fortune: first.fortune });
    expect(openPouch(state, at(2026, 12, 29, 20))).toBeUndefined();
    const second = openPouch(state, at(2026, 12, 31))!;
    expect(second.hat).toBeUndefined();
    const third = openPouch(second.state, at(2027, 1, 2))!;
    expect(third.hat).toBe('jobawi');
    expect(third.state.hats).toMatchObject({ tickets: 4, owned: { sunrise: 1, jobawi: 1 } });
    expect(isPetState(third.state)).toBe(true);
    // 다음 해에는 처음부터 다시 센다.
    expect(viewPouch(third.state, at(2027, 12, 30))).toMatchObject({ season: 2028, opened: 0, today: false });
    expect(openPouch(third.state, at(2027, 12, 30))!.hat).toBe('sunrise');
  });
  it('기기 시계가 거꾸로 가도 연 날짜를 순서대로 남긴다', () => {
    const later = openPouch(createPetState(), at(2027, 1, 2))!.state;
    const back = openPouch(later, at(2026, 12, 30))!.state;
    expect(back.newYear!.days).toEqual(['2026-12-30', '2027-01-02']);
    expect(isPetState(back)).toBe(true);
  });
  it('운세는 날짜마다 정해지고, 기록 형식을 검사한다', () => {
    expect(fortuneFor('2027-01-01', 5)).toBe(fortuneFor('2027-01-01', 5));
    expect(new Set(Array.from({ length: 60 }, (_, i) => fortuneFor('2027-01-01', i))).size).toBeGreaterThan(fortunes.length / 2);
    expect(validNewYearPouch({ season: 2027, days: ['2026-12-29', '2027-01-01'] })).toBe(true);
    expect(validNewYearPouch({ season: 2027, days: ['2027-01-01', '2026-12-29'] })).toBe(false);
    expect(validNewYearPouch({ season: 2027, days: ['2025-12-29'] })).toBe(false);
    expect(validNewYearPouch({ season: 2027, days: [] })).toBe(false);
    expect(validNewYearPouch({ season: 2027, days: Array.from({ length: maxPouches + 1 }, (_, i) => `2027-01-0${i + 1}`) })).toBe(false);
  });
  it('뽑기에서는 한정 모자가 나오지 않는다', () => {
    const seen = new Set(Array.from({ length: 3000 }, (_, i) => rollHat('s' + i)));
    expect(seen.has('sunrise') || seen.has('jobawi')).toBe(false);
  });
  it('복주머니 명령은 팝업에서만 받고, Background는 주간이 아니면 거절하며 일기에 적는다', async () => {
    const base = { ...envelope, requestId: 'r', expectedPetId: 'pet', type: 'NEW_YEAR_POUCH' };
    expect(parseCommand({ ...base, payload: {} }, 'popup')).toMatchObject({ type: 'NEW_YEAR_POUCH' });
    expect(parseCommand({ ...base, payload: { day: 'x' } }, 'popup')).toMatchObject({ code: 'VALIDATION_ERROR' });
    expect(parseCommand({ ...base, payload: {} }, 'content')).toMatchObject({ code: 'FORBIDDEN' });

    vi.useFakeTimers({ toFake: ['Date'] });
    let saved: PetState = createPetState();
    const run = createStateWriter({ read: async () => structuredClone(saved), write: async next => {
      expect(isPetState(next)).toBe(true); saved = structuredClone(next);
    } });
    const open = () => run({ type: 'NEW_YEAR_POUCH', expectedPetId: saved.pet.id, requestId: crypto.randomUUID(), payload: {} } as Mutation);
    vi.setSystemTime(at(2026, 12, 15));
    expect(await open()).toMatchObject({ ok: false, code: 'CONFLICT' });
    vi.setSystemTime(at(2027, 1, 1));
    expect(await open()).toMatchObject({ ok: true });
    expect(await open()).toMatchObject({ ok: false, code: 'CONFLICT' });
    expect(saved.diary).toEqual([{ day: '2027-01-01', pouch: true, hats: ['sunrise'] }]);
  });
});
