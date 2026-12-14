import type { PlainMessage } from '../i18n';
import { isCompanionId, type CompanionId } from './companions';
import { isCounter, isRecord } from './state';

// 친구를 정해진 시간 동안 모험에 보낸다. 출발과 도착 시각만 저장하고, 돌아왔는지는 볼 때 계산한다.
export const tripIds = ['short', 'half', 'night'] as const;
export type TripId = typeof tripIds[number];
export const trips: Record<TripId, { minutes: number; xp: number; label: PlainMessage }> = {
  short: { minutes: 30, xp: 3, label: 'tripShort' },
  half: { minutes: 120, xp: 8, label: 'tripHalf' },
  night: { minutes: 480, xp: 15, label: 'tripNight' },
};

export const placeIds = ['forest', 'seaside', 'cloudGarden', 'library', 'starStation', 'rainyAlley', 'strawberryFarm', 'snowHill'] as const;
export type PlaceId = typeof placeIds[number];
type Place = { name: PlainMessage; story: PlainMessage; souvenir: PlainMessage };
export const places: Record<PlaceId, Place> = {
  forest: { name: 'placeForest', story: 'storyForest', souvenir: 'souvenirAcorn' },
  seaside: { name: 'placeSeaside', story: 'storySeaside', souvenir: 'souvenirShell' },
  cloudGarden: { name: 'placeCloudGarden', story: 'storyCloudGarden', souvenir: 'souvenirCloud' },
  library: { name: 'placeLibrary', story: 'storyLibrary', souvenir: 'souvenirBookmark' },
  starStation: { name: 'placeStarStation', story: 'storyStarStation', souvenir: 'souvenirTicket' },
  rainyAlley: { name: 'placeRainyAlley', story: 'storyRainyAlley', souvenir: 'souvenirLeafUmbrella' },
  strawberryFarm: { name: 'placeStrawberryFarm', story: 'storyStrawberryFarm', souvenir: 'souvenirStrawberry' },
  snowHill: { name: 'placeSnowHill', story: 'storySnowHill', souvenir: 'souvenirSnowButton' },
};

export interface Adventure { id: CompanionId; trip: TripId; place: PlaceId; startedAt: number; endsAt: number }
export type Souvenirs = Partial<Record<PlaceId, number>>;
export const maxSouvenirCount = 9999;

const isTrip = (v: unknown): v is TripId => tripIds.some(id => id === v);
export const isPlace = (v: unknown): v is PlaceId => placeIds.some(id => id === v);

export function validAdventure(v: unknown): v is Adventure {
  return isRecord(v) && Object.keys(v).length === 5 && isCompanionId(v.id) && isTrip(v.trip) && isPlace(v.place) &&
    isCounter(v.startedAt) && isCounter(v.endsAt) && v.endsAt - v.startedAt === trips[v.trip].minutes * 60_000;
}
export function validSouvenirs(v: unknown): v is Souvenirs {
  return isRecord(v) && Object.entries(v).every(([id, count]) => isPlace(id) && isCounter(count) && count >= 1 && count <= maxSouvenirCount);
}

function hash(text: string) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  return h >>> 0;
}

// 아직 못 받은 기념품이 있는 곳을 열에 일곱 번 고른다. 요청 ID로 정해서 재시도해도 같은 곳이다.
export function pickPlace(seed: string, owned: Souvenirs | undefined): PlaceId {
  const h = hash(seed);
  const fresh = placeIds.filter(id => !owned?.[id]);
  if (fresh.length && h % 10 < 7) return fresh[Math.floor(h / 10) % fresh.length]!;
  return placeIds[Math.floor(h / 10) % placeIds.length]!;
}

export function startAdventure(id: CompanionId, trip: TripId, now: number, seed: string, owned: Souvenirs | undefined): Adventure {
  return { id, trip, place: pickPlace(seed, owned), startedAt: now, endsAt: now + trips[trip].minutes * 60_000 };
}

export const hasReturned = (adventure: Adventure, now: number) => now >= adventure.endsAt;
