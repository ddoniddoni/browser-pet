import { t, type PlainMessage } from '../i18n';
import { isCounter, isRecord, type PetState } from './state';
import { companionIds, hasCompanion, projectCompanion } from './companions';
import { placeIds } from './adventure';
import { hatIds, hats } from './hats';
import { plantKinds } from './garden';
import { levelOf, maxLevel } from './levels';
import { viewWishes, wishKinds, type WishKind } from './wishes';

// 업적 배지. 한 번 받은 배지는 받은 시각과 함께 남고, 바탕 기록이 줄어도 사라지지 않는다.
// 평생 돌봄 횟수(stats)는 Background가 보상이 지급된 행동만 센다.
export type StatKey = WishKind | 'bestStreak';
export type Stats = Partial<Record<StatKey, number>>;
export type BadgeGroup = 'care' | 'feed' | 'play' | 'paw' | 'walk' | 'wish' | 'trip' | 'hat' | 'leaf' | 'crown' | 'book' | 'pouch' | 'focus';

interface BadgeRule { group: BadgeGroup; need: number; label: PlainMessage; hint: PlainMessage; have: (state: PetState) => number }

const stat = (key: StatKey) => (state: PetState) => state.stats?.[key] ?? 0;
const drawable = hatIds.filter(id => hats[id].rarity !== 'seasonal');

export const badgeIds = [
  'firstPet', 'petMaster', 'chef', 'playmate', 'highFive', 'pathPainter', 'wishWeek',
  'firstTrip', 'worldTour', 'firstHat', 'legend', 'hatCollector', 'greenThumb', 'florist',
  'topLevel', 'diarist', 'luckyYear', 'focusFriend',
] as const;
export type BadgeId = typeof badgeIds[number];

export const badgeRules: Record<BadgeId, BadgeRule> = {
  firstPet: { group: 'care', need: 1, label: 'badgeFirstPet', hint: 'badgeFirstPetHint', have: stat('pet') },
  petMaster: { group: 'care', need: 100, label: 'badgePetMaster', hint: 'badgePetMasterHint', have: stat('pet') },
  chef: { group: 'feed', need: 50, label: 'badgeChef', hint: 'badgeChefHint', have: stat('feed') },
  playmate: { group: 'play', need: 30, label: 'badgePlaymate', hint: 'badgePlaymateHint', have: stat('play') },
  highFive: { group: 'paw', need: 20, label: 'badgeHighFive', hint: 'badgeHighFiveHint', have: stat('highfive') },
  pathPainter: { group: 'walk', need: 10, label: 'badgePathPainter', hint: 'badgePathPainterHint', have: stat('walk') },
  wishWeek: { group: 'wish', need: 7, label: 'badgeWishWeek', hint: 'badgeWishWeekHint', have: stat('bestStreak') },
  firstTrip: { group: 'trip', need: 1, label: 'badgeFirstTrip', hint: 'badgeFirstTripHint',
    have: s => Object.values(s.souvenirs ?? {}).reduce((a, b) => a + (b ?? 0), 0) },
  worldTour: { group: 'trip', need: placeIds.length, label: 'badgeWorldTour', hint: 'badgeWorldTourHint',
    have: s => placeIds.filter(id => s.souvenirs?.[id]).length },
  firstHat: { group: 'hat', need: 1, label: 'badgeFirstHat', hint: 'badgeFirstHatHint',
    have: s => hatIds.filter(id => s.hats?.owned[id]).length },
  legend: { group: 'hat', need: 1, label: 'badgeLegend', hint: 'badgeLegendHint',
    have: s => hatIds.filter(id => hats[id].rarity === 'legendary' && s.hats?.owned[id]).length },
  hatCollector: { group: 'hat', need: drawable.length, label: 'badgeHatCollector', hint: 'badgeHatCollectorHint',
    have: s => drawable.filter(id => s.hats?.owned[id]).length },
  greenThumb: { group: 'leaf', need: 1, label: 'badgeGreenThumb', hint: 'badgeGreenThumbHint',
    have: s => Object.values(s.garden?.harvests ?? {}).reduce((a, b) => a + (b ?? 0), 0) },
  florist: { group: 'leaf', need: plantKinds.length, label: 'badgeFlorist', hint: 'badgeFloristHint',
    have: s => plantKinds.filter(kind => s.garden?.harvests?.[kind]).length },
  topLevel: { group: 'crown', need: maxLevel, label: 'badgeTopLevel', hint: 'badgeTopLevelHint',
    have: s => Math.max(...companionIds(s).filter(id => hasCompanion(s, id)).map(id => levelOf(projectCompanion(s, id).care.xp))) },
  diarist: { group: 'book', need: 7, label: 'badgeDiarist', hint: 'badgeDiaristHint', have: s => s.diary?.length ?? 0 },
  luckyYear: { group: 'pouch', need: 7, label: 'badgeLuckyYear', hint: 'badgeLuckyYearHint', have: s => s.newYear?.days.length ?? 0 },
  focusFriend: { group: 'focus', need: 1, label: 'badgeFocusFriend', hint: 'badgeFocusFriendHint',
    have: s => (s.memories ?? []).filter(card => card.kind === 'focus').length },
};

export type Badges = Partial<Record<BadgeId, number>>;
const isBadge = (v: unknown): v is BadgeId => badgeIds.some(id => id === v);
const statKeys: StatKey[] = [...wishKinds, 'bestStreak'];
export const maxStat = 999_999;

export function validStats(v: unknown): v is Stats {
  return isRecord(v) && Object.keys(v).length > 0 && Object.entries(v).every(([key, n]) =>
    statKeys.some(k => k === key) && isCounter(n) && n >= 1 && n <= maxStat);
}
export function validBadges(v: unknown): v is Badges {
  return isRecord(v) && Object.keys(v).length > 0 && Object.entries(v).every(([id, at]) => isBadge(id) && isCounter(at));
}

export const progressOf = (state: PetState, id: BadgeId) => Math.min(badgeRules[id].need, Math.max(0, badgeRules[id].have(state)));

// 저장 직전에 평생 횟수를 세고 새로 채운 배지를 붙인다. 바뀐 것이 없으면 상태를 그대로 돌려준다.
export function awardBadges(after: PetState, wish: WishKind | undefined, now: number): PetState {
  let next = after;
  const stats: Stats = { ...after.stats };
  let counted = false;
  if (wish) { stats[wish] = Math.min(maxStat, (stats[wish] ?? 0) + 1); counted = true; }
  const streak = viewWishes(after, now).streak;
  if (streak > (stats.bestStreak ?? 0)) { stats.bestStreak = Math.min(maxStat, streak); counted = true; }
  if (counted) next = { ...next, stats };
  const fresh = badgeIds.filter(id => !next.badges?.[id] && badgeRules[id].have(next) >= badgeRules[id].need);
  if (!fresh.length) return next;
  return { ...next, badges: { ...next.badges, ...Object.fromEntries(fresh.map(id => [id, now])) } };
}

// 저장 전후를 비교해 방금 받은 배지를 알려 준다.
export function newBadges(before: PetState, after: PetState): BadgeId[] {
  return badgeIds.filter(id => after.badges?.[id] && !before.badges?.[id]);
}
export function badgeText(ids: BadgeId[]) {
  return ids.length ? t('badgeEarned', ids.map(id => t(badgeRules[id].label)).join(', ')) : '';
}
