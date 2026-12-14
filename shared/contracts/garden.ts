import type { PlainMessage } from '../i18n';
import { isCounter, isRecord, type PetState } from './state';
import { grantTicket } from './hats';
import { localDay } from './wishes';

// 다락방 창가 화분. 씨앗을 심으면 실제 시간으로 자라고, 하루 한 번 물을 주면 하루치 더 자란다.
// Background 타이머 없이 심은 시각과 물 준 날짜만 저장하고, 자란 정도는 볼 때 계산한다.
export const plantKinds = ['daisy', 'strawberry', 'sunflower', 'moonflower'] as const;
export type PlantKind = typeof plantKinds[number];
export const plants: Record<PlantKind, { days: number; tickets: number; unlock: number; label: PlainMessage }> = {
  daisy: { days: 3, tickets: 1, unlock: 0, label: 'plantDaisy' },
  strawberry: { days: 4, tickets: 1, unlock: 1, label: 'plantStrawberry' },
  sunflower: { days: 5, tickets: 2, unlock: 2, label: 'plantSunflower' },
  moonflower: { days: 6, tickets: 2, unlock: 4, label: 'plantMoonflower' },
};
export const isPlantKind = (v: unknown): v is PlantKind => plantKinds.some(kind => kind === v);

export interface Pot { kind: PlantKind; plantedAt: number; watered: string[] }
export interface Garden { pot?: Pot; harvests?: Partial<Record<PlantKind, number>> }

export const maxHarvests = 9999;
const dayMs = 86_400_000;
const dayPattern = /^\d{4}-\d\d-\d\d$/;

function validPot(v: unknown): v is Pot {
  if (!isRecord(v) || Object.keys(v).length !== 3 || !isPlantKind(v.kind) || !isCounter(v.plantedAt)) return false;
  const watered = v.watered;
  return Array.isArray(watered) && watered.length <= plants[v.kind].days &&
    watered.every((day, i) => typeof day === 'string' && dayPattern.test(day) && (i === 0 || (watered[i - 1] as string) < day));
}
export function validGarden(v: unknown): v is Garden {
  if (!isRecord(v)) return false;
  const keys = Object.keys(v);
  if (!keys.length || keys.some(key => key !== 'pot' && key !== 'harvests')) return false;
  if (Object.hasOwn(v, 'pot') && !validPot(v.pot)) return false;
  return !Object.hasOwn(v, 'harvests') || (isRecord(v.harvests) && Object.keys(v.harvests).length > 0 &&
    Object.entries(v.harvests).every(([kind, n]) => isPlantKind(kind) && isCounter(n) && n >= 1 && n <= maxHarvests));
}

export const harvestCount = (garden: Garden | undefined) =>
  Object.values(garden?.harvests ?? {}).reduce((sum, n) => sum + (n ?? 0), 0);
export const isUnlocked = (garden: Garden | undefined, kind: PlantKind) => harvestCount(garden) >= plants[kind].unlock;

// 0 씨앗, 1 새싹, 2 잎, 3 꽃봉오리, 4 활짝.
export type Stage = 0 | 1 | 2 | 3 | 4;
export interface PotView { pot: Pot; progress: number; stage: Stage; bloomed: boolean; wateredToday: boolean }

export function viewPot(pot: Pot, now: number): PotView {
  const { days } = plants[pot.kind];
  // 시계가 거꾸로 가도 자란 만큼은 줄지 않게 경과 시간은 0 아래로 내려가지 않는다.
  const grown = Math.max(0, now - pot.plantedAt) / dayMs + pot.watered.length;
  const progress = Math.min(1, grown / days);
  const stage: Stage = progress >= 1 ? 4 : progress >= .75 ? 3 : progress >= .45 ? 2 : progress >= .15 ? 1 : 0;
  return { pot, progress, stage, bloomed: progress >= 1, wateredToday: pot.watered.includes(localDay(now)) };
}

function withGarden(state: PetState, garden: Garden): PetState {
  const next = { ...state };
  if (garden.pot || garden.harvests) next.garden = garden;
  else delete next.garden;
  return next;
}

// 할 수 없는 일이면 undefined를 돌려준다.
export function plant(state: PetState, kind: PlantKind, now: number): PetState | undefined {
  const garden = state.garden ?? {};
  if (garden.pot || !isUnlocked(garden, kind)) return;
  return withGarden(state, { ...garden, pot: { kind, plantedAt: now, watered: [] } });
}
export function water(state: PetState, now: number): PetState | undefined {
  const pot = state.garden?.pot;
  if (!pot) return;
  const view = viewPot(pot, now);
  if (view.bloomed || view.wateredToday) return;
  const watered = [...pot.watered, localDay(now)].sort();
  return withGarden(state, { ...state.garden, pot: { ...pot, watered } });
}
export function harvest(state: PetState, now: number): { state: PetState; kind: PlantKind; tickets: number } | undefined {
  const garden = state.garden, pot = garden?.pot;
  if (!pot || !viewPot(pot, now).bloomed) return;
  const harvests = { ...garden.harvests, [pot.kind]: Math.min(maxHarvests, (garden.harvests?.[pot.kind] ?? 0) + 1) };
  const { tickets } = plants[pot.kind];
  return { state: grantTicket(withGarden(state, { harvests }), tickets), kind: pot.kind, tickets };
}
