import { t, type PlainMessage } from '../i18n';
import { isCounter, isRecord, type PetState } from './state';
import { projectCompanion, type CompanionId } from './companions';
import { isImagePetId } from './image-pet';
import type { CareState } from './care';

// 하루에 소원 세 개. 쓰다듬기는 늘 들어 있고 나머지 둘은 날짜와 프로필 생성 시각으로 고른다.
// 백업을 복원해 프로필 ID가 바뀌어도 같은 날의 소원은 그대로다.
export const wishKinds = ['pet', 'feed', 'play', 'highfive', 'walk'] as const;
export type WishKind = typeof wishKinds[number];
export interface Wish { kind: WishKind; goal: number; label: PlainMessage }
export const wishBook: Record<WishKind, Wish> = {
  pet: { kind: 'pet', goal: 3, label: 'wishPet' },
  feed: { kind: 'feed', goal: 2, label: 'wishFeed' },
  play: { kind: 'play', goal: 1, label: 'wishPlay' },
  highfive: { kind: 'highfive', goal: 1, label: 'wishHighFive' },
  walk: { kind: 'walk', goal: 1, label: 'wishWalk' },
};
export const wishBonusXp = 10;
// 연속 7일째마다 보너스를 두 배로 준다.
export const weekBonusXp = 20;

// day: 진행 중인 날, counts: 그날 센 횟수, streakDay: 소원을 모두 들어준 마지막 날.
export interface WishDiary { day: string; counts: Partial<Record<WishKind, number>>; streak: number; streakDay?: string }

const dayPattern = /^\d{4}-\d\d-\d\d$/;
export function localDay(at: number) {
  const date = new Date(at);
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
}
function dayBefore(day: string) {
  const [y, m, d] = day.split('-').map(Number);
  return localDay(new Date(y!, m! - 1, d! - 1, 12).getTime());
}

function hash(text: string) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  return h >>> 0;
}

export function wishesFor(day: string, seed: number): Wish[] {
  const rest = wishKinds.filter(kind => kind !== 'pet');
  const mix = hash(day + ':' + seed);
  const first = rest[mix % rest.length]!;
  const others = rest.filter(kind => kind !== first);
  const second = others[Math.floor(mix / rest.length) % others.length]!;
  return [wishBook.pet, wishBook[first], wishBook[second]];
}

export function validWishDiary(value: unknown): value is WishDiary {
  if (!isRecord(value) || typeof value.day !== 'string' || !dayPattern.test(value.day) || !isCounter(value.streak)) return false;
  const hasStreakDay = Object.hasOwn(value, 'streakDay');
  if (hasStreakDay && (typeof value.streakDay !== 'string' || !dayPattern.test(value.streakDay))) return false;
  if (Object.keys(value).length !== 3 + Number(hasStreakDay) || !isRecord(value.counts)) return false;
  return Object.entries(value.counts).every(([kind, count]) =>
    wishKinds.some(k => k === kind) && isCounter(count) && count <= wishBook[kind as WishKind].goal);
}

export interface WishView {
  day: string;
  wishes: { wish: Wish; count: number; done: boolean }[];
  allDone: boolean;
  streak: number;
}

// 날짜가 바뀌었으면 빈 진행으로 보고, 어제나 오늘 이어진 연속 기록만 보여 준다.
export function viewWishes(state: PetState, now: number): WishView {
  const day = localDay(now), diary = state.wishes;
  const counts = diary?.day === day ? diary.counts : {};
  const wishes = wishesFor(day, state.pet.createdAt).map(wish => {
    const count = Math.min(wish.goal, counts[wish.kind] ?? 0);
    return { wish, count, done: count >= wish.goal };
  });
  const alive = diary?.streakDay === day || diary?.streakDay === dayBefore(day);
  return { day, wishes, allDone: diary?.streakDay === day, streak: alive ? diary!.streak : 0 };
}

export interface WishOutcome { state: PetState; fulfilled?: WishKind; bonus?: number; streak?: number }

// 원본 프로필에서 해당 친구의 돌봄 기록 자리에만 경험치를 더한다.
function grantXp(state: PetState, id: CompanionId, xp: number): PetState {
  const add = (care: CareState) => ({ ...care, xp: Math.min(Number.MAX_SAFE_INTEGER, care.xp + xp) });
  if (state.pet.speciesId === id) return { ...state, care: add(state.care) };
  if (isImagePetId(id)) {
    const pet = state.imagePets?.[id];
    return pet ? { ...state, imagePets: { ...state.imagePets, [id]: { ...pet, care: add(pet.care) } } } : state;
  }
  const view = projectCompanion(state, id);
  return { ...state, restingPets: { ...state.restingPets, [id]: { name: view.pet.name, care: add(view.care) } } };
}

// 한 번의 행동을 오늘의 소원에 센다. 세 소원을 모두 채운 순간 행동한 친구에게 보너스 경험치를 준다.
export function countWish(state: PetState, kind: WishKind, actor: CompanionId, now: number): WishOutcome {
  const view = viewWishes(state, now);
  const entry = view.wishes.find(item => item.wish.kind === kind);
  if (!entry || entry.done || view.allDone) return { state };
  const previous = state.wishes;
  const counts = { ...(previous?.day === view.day ? previous.counts : {}), [kind]: entry.count + 1 };
  const fulfilled = entry.count + 1 >= entry.wish.goal ? kind : undefined;
  const allDone = view.wishes.every(item => item.wish.kind === kind ? item.count + 1 >= item.wish.goal : item.done);
  let wishes: WishDiary = { day: view.day, counts, streak: previous?.streak ?? 0,
    ...(previous?.streakDay && { streakDay: previous.streakDay }) };
  if (!allDone) return { state: { ...state, wishes }, ...(fulfilled && { fulfilled }) };
  const streak = view.streak + 1;
  wishes = { ...wishes, streak, streakDay: view.day };
  const bonus = streak % 7 === 0 ? weekBonusXp : wishBonusXp;
  return { state: grantXp({ ...state, wishes }, actor, bonus), fulfilled: kind, bonus, streak };
}

export interface WishNews { fulfilled: Wish[]; bonus?: number; streak?: number }

// 저장 전후 상태를 비교해 방금 이룬 소원과 받은 보너스를 알려 준다. 응답 형식은 바꾸지 않는다.
export function wishNews(before: PetState, after: PetState, now: number): WishNews | undefined {
  const old = viewWishes(before, now), next = viewWishes(after, now);
  if (old.day !== next.day) return;
  const fulfilled = next.wishes.filter((item, i) => item.done && !old.wishes[i]?.done).map(item => item.wish);
  const finished = next.allDone && !old.allDone;
  if (!fulfilled.length && !finished) return;
  return { fulfilled, ...(finished && { bonus: next.streak % 7 === 0 ? weekBonusXp : wishBonusXp, streak: next.streak }) };
}

export function wishText(news: WishNews) {
  return [...news.fulfilled.map(wish => t('wishFulfilled', t(wish.label))), ...(news.bonus ? [t('wishBonus', news.bonus)] : [])].join(' ');
}
