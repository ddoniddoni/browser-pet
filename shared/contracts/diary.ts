import { isCounter, isRecord, type PetState } from './state';
import { companionIds, hasCompanion, isCompanionId, projectCompanion, type CompanionId } from './companions';
import { isPlace, type PlaceId } from './adventure';
import { closetOf, drawnHat, isHatId, type HatId } from './hats';
import { levelOf, maxLevel } from './levels';
import { localDay, viewWishes, wishKinds, type WishKind } from './wishes';
import { harvestCount, isPlantKind, type PlantKind } from './garden';

// 다락방 일기. 하루에 한 장, 그날 친구들과 한 일을 Background가 적어 둔다.
// 웹페이지 내용은 적지 않고, 이 확장 안에서 일어난 돌봄과 놀이만 센다.
export interface DiaryDay {
  day: string;
  // 친구마다 돌봄과 놀이 횟수. 오늘의 소원과 같은 다섯 가지를 센다.
  acts?: Partial<Record<CompanionId, Partial<Record<WishKind, number>>>>;
  trips?: { id: CompanionId; place: PlaceId }[];
  hats?: HatId[];
  levels?: { id: CompanionId; level: number }[];
  // 그날 소원을 모두 들어줬다면 그때의 연속 일수.
  wishes?: number;
  // 새해 복주머니를 연 날.
  pouch?: true;
  // 창가 화분: 심은 씨앗, 물 준 날, 거둔 꽃.
  sowed?: PlantKind;
  watered?: true;
  blooms?: PlantKind[];
}

export const diaryDays = 30;
export const maxDiaryCount = 999;
export const maxDiaryItems = 12;
const dayPattern = /^\d{4}-\d\d-\d\d$/;

function validActs(value: unknown) {
  return isRecord(value) && Object.entries(value).every(([id, acts]) => isCompanionId(id) && isRecord(acts) &&
    Object.keys(acts).length > 0 && Object.entries(acts).every(([kind, count]) =>
      wishKinds.some(k => k === kind) && isCounter(count) && count >= 1 && count <= maxDiaryCount));
}
function validList<T>(value: unknown, item: (v: unknown) => v is T) {
  return Array.isArray(value) && value.length > 0 && value.length <= maxDiaryItems && value.every(item);
}
const isTrip = (v: unknown): v is { id: CompanionId; place: PlaceId } =>
  isRecord(v) && Object.keys(v).length === 2 && isCompanionId(v.id) && isPlace(v.place);
const isLevel = (v: unknown): v is { id: CompanionId; level: number } =>
  isRecord(v) && Object.keys(v).length === 2 && isCompanionId(v.id) && Number.isInteger(v.level) &&
  (v.level as number) >= 2 && (v.level as number) <= maxLevel;

export function validDiaryDay(value: unknown): value is DiaryDay {
  if (!isRecord(value) || typeof value.day !== 'string' || !dayPattern.test(value.day)) return false;
  const keys = Object.keys(value);
  if (keys.some(key => !['day', 'acts', 'trips', 'hats', 'levels', 'wishes', 'pouch', 'sowed', 'watered', 'blooms'].includes(key))) return false;
  if (Object.hasOwn(value, 'acts') && !validActs(value.acts)) return false;
  if (Object.hasOwn(value, 'trips') && !validList(value.trips, isTrip)) return false;
  if (Object.hasOwn(value, 'hats') && !validList(value.hats, isHatId)) return false;
  if (Object.hasOwn(value, 'levels') && !validList(value.levels, isLevel)) return false;
  if (Object.hasOwn(value, 'wishes') && (!isCounter(value.wishes) || value.wishes < 1)) return false;
  if (Object.hasOwn(value, 'pouch') && value.pouch !== true) return false;
  if (Object.hasOwn(value, 'watered') && value.watered !== true) return false;
  if (Object.hasOwn(value, 'sowed') && !isPlantKind(value.sowed)) return false;
  if (Object.hasOwn(value, 'blooms') && !validList(value.blooms, isPlantKind)) return false;
  return keys.length > 1;
}

// 날짜 순서대로, 날마다 한 장씩, 최근 30장까지.
export function validDiary(value: unknown): value is DiaryDay[] {
  return Array.isArray(value) && value.length > 0 && value.length <= diaryDays && value.every(validDiaryDay) &&
    value.every((page, i) => i === 0 || (value[i - 1] as DiaryDay).day < page.day);
}

export interface DiaryEvent { wish?: WishKind; actor?: CompanionId }

function xpOf(state: PetState, id: CompanionId) {
  return hasCompanion(state, id) ? projectCompanion(state, id).care.xp : 0;
}

// 저장 직전에 전후 상태를 비교해 오늘 장에 적는다. 적을 일이 없으면 상태를 그대로 돌려준다.
export function writeDiary(before: PetState, after: PetState, event: DiaryEvent, now: number): PetState {
  const day = localDay(now);
  const pages = after.diary ?? [];
  // 기기 시계가 거꾸로 가도 날짜 순서를 지킨다. 같은 날의 장이 있으면 그 장에 이어 쓴다.
  const found = pages.find(item => item.day === day);
  const page: DiaryDay = found ? structuredClone(found) : { day };
  let changed = false;
  const push = <T>(list: T[] | undefined, item: T) => {
    changed = true;
    return [...(list ?? []), item].slice(-maxDiaryItems);
  };

  if (event.wish && event.actor) {
    const acts = page.acts ?? {}, mine = acts[event.actor] ?? {};
    mine[event.wish] = Math.min(maxDiaryCount, (mine[event.wish] ?? 0) + 1);
    page.acts = { ...acts, [event.actor]: mine };
    changed = true;
  }
  const trip = before.adventure;
  if (trip && !after.adventure && (after.souvenirs?.[trip.place] ?? 0) > (before.souvenirs?.[trip.place] ?? 0))
    page.trips = push(page.trips, { id: trip.id, place: trip.place });
  const hat = drawnHat(closetOf(before), closetOf(after));
  if (hat) page.hats = push(page.hats, hat);
  for (const id of companionIds(after)) {
    const from = levelOf(xpOf(before, id)), to = levelOf(xpOf(after, id));
    if (to > from && hasCompanion(before, id)) page.levels = push(page.levels, { id, level: to });
  }
  const wishBefore = viewWishes(before, now), wishAfter = viewWishes(after, now);
  if (wishAfter.allDone && !wishBefore.allDone) { page.wishes = wishAfter.streak; changed = true; }
  if ((after.newYear?.days.length ?? 0) > (before.newYear?.season === after.newYear?.season ? before.newYear?.days.length ?? 0 : 0)) {
    page.pouch = true; changed = true;
  }
  const oldPot = before.garden?.pot, newPot = after.garden?.pot;
  if (newPot && newPot.plantedAt !== oldPot?.plantedAt) { page.sowed = newPot.kind; changed = true; }
  if (newPot && oldPot && newPot.plantedAt === oldPot.plantedAt && newPot.watered.length > oldPot.watered.length) {
    page.watered = true; changed = true;
  }
  if (oldPot && harvestCount(after.garden) > harvestCount(before.garden)) page.blooms = push(page.blooms, oldPot.kind);

  if (!changed) return after;
  const diary = [...pages.filter(item => item.day !== day), page].sort((a, b) => a.day < b.day ? -1 : 1);
  return { ...after, diary: diary.slice(-diaryDays) };
}

export type DiaryMood = 'cozy' | 'busy' | 'festive';
export function diaryMood(page: DiaryDay): DiaryMood {
  const acts = Object.values(page.acts ?? {}).reduce((sum, acts) =>
    sum + Object.values(acts ?? {}).reduce((a, b) => a + (b ?? 0), 0), 0);
  const big = (page.trips?.length ?? 0) + (page.hats?.length ?? 0) + (page.levels?.length ?? 0) + (page.wishes ? 1 : 0) + (page.pouch ? 1 : 0) + (page.blooms?.length ?? 0);
  if (acts + 3 * big >= 15) return 'festive';
  if (acts + 3 * big >= 5) return 'busy';
  return 'cozy';
}

// 그날 장에 이름이 나오는 친구 순서. 지금 없는 친구(지운 사진 친구)는 빼고 보여 준다.
export function diaryFriends(state: PetState, page: DiaryDay): CompanionId[] {
  const seen: CompanionId[] = [];
  const add = (id: CompanionId) => { if (!seen.includes(id) && hasCompanion(state, id)) seen.push(id); };
  Object.keys(page.acts ?? {}).forEach(id => add(id as CompanionId));
  page.trips?.forEach(trip => add(trip.id));
  page.levels?.forEach(level => add(level.id));
  return seen;
}
