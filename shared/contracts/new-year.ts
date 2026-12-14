import type { PlainMessage } from '../i18n';
import { isRecord, type PetState } from './state';
import { closetOf, giveHat, grantTicket, type HatId } from './hats';
import { localDay } from './wishes';
import { newYearSeason } from '../../features/pet/core/season';

// 새해 복주머니. 새해 주간(12월 29일부터 1월 4일까지) 하루에 한 번 연다.
// 열 때마다 모자 뽑기권 한 장과 올해의 운세 한 줄을 받고, 첫째와 셋째 주머니에는 한정 모자가 들어 있다.
export interface NewYearPouch { season: number; days: string[] }

export const pouchHats: Partial<Record<number, HatId>> = { 1: 'sunrise', 3: 'jobawi' };
export const maxPouches = 7;
export const fortunes = [
  'fortuneNap', 'fortuneSnack', 'fortuneSunny', 'fortuneFriend', 'fortuneWalk', 'fortuneHat',
  'fortunePaws', 'fortuneStar', 'fortuneCozy', 'fortuneBrave', 'fortuneSong', 'fortuneWish',
] as const satisfies readonly PlainMessage[];

const dayPattern = /^\d{4}-\d\d-\d\d$/;
export function validNewYearPouch(value: unknown): value is NewYearPouch {
  if (!isRecord(value) || Object.keys(value).length !== 2 || !Number.isInteger(value.season)) return false;
  const { season, days } = value as { season: number; days: unknown };
  if (season < 2000 || season > 9999 || !Array.isArray(days) || days.length < 1 || days.length > maxPouches) return false;
  // 그 해 주간의 날짜만 오름차순으로 한 번씩.
  return days.every((day, i) => typeof day === 'string' && dayPattern.test(day) &&
    (day.startsWith(season - 1 + '-12-') || day.startsWith(season + '-01-')) && (i === 0 || (days[i - 1] as string) < day));
}

function hash(text: string) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  return h >>> 0;
}
// 날짜와 프로필 생성 시각으로 정해서 같은 날에는 늘 같은 운세가 나온다.
export const fortuneFor = (day: string, seed: number) => fortunes[hash(day + ':' + seed) % fortunes.length]!;

export interface PouchView {
  season: number;
  opened: number;
  today: boolean;
  fortune?: PlainMessage;
  nextHat?: { at: number; hat: HatId };
}

// 새해 주간이 아니면 undefined. 지난해의 기록은 세지 않는다.
export function viewPouch(state: PetState, now: number): PouchView | undefined {
  const season = newYearSeason(new Date(now));
  if (!season) return;
  const day = localDay(now);
  const days = state.newYear?.season === season ? state.newYear.days : [];
  const today = days.includes(day);
  const upcoming = Object.entries(pouchHats).map(([at, hat]) => ({ at: Number(at), hat: hat! }))
    .find(item => item.at > days.length);
  return { season, opened: days.length, today, ...(today && { fortune: fortuneFor(day, state.pet.createdAt) }),
    ...(upcoming && { nextHat: upcoming }) };
}

export interface PouchGift { state: PetState; hat?: HatId; fortune: PlainMessage }

// 주간이 아니거나 오늘 이미 열었으면 undefined.
export function openPouch(state: PetState, now: number): PouchGift | undefined {
  const view = viewPouch(state, now);
  if (!view || view.today || view.opened >= maxPouches) return;
  const day = localDay(now), count = view.opened + 1;
  const days = state.newYear?.season === view.season ? state.newYear.days : [];
  let next = grantTicket({ ...state, newYear: { season: view.season, days: [...days, day].sort() } });
  const hat = pouchHats[count];
  if (hat) next = { ...next, hats: giveHat(closetOf(next), hat) };
  return { state: next, ...(hat && { hat }), fortune: fortuneFor(day, state.pet.createdAt) };
}
