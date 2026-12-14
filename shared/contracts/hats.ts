import type { PlainMessage } from '../i18n';
import { isCounter, isRecord, type PetState } from './state';
import { isPetSpeciesId, type PetSpeciesId } from '../../features/pet/definitions/species';

// 모자 뽑기. 뽑기권으로 무작위 모자를 하나 받고, 모은 모자는 기본 친구 셋이 각자 골라 쓴다.
export const rarities = ['common', 'uncommon', 'rare', 'legendary'] as const;
type DrawRarity = typeof rarities[number];
// 한정 모자는 뽑기에서 나오지 않고 새해 복주머니에서만 받는다.
export type Rarity = DrawRarity | 'seasonal';
// 백분율. 합은 100이다.
export const rarityOdds: Record<DrawRarity, number> = { common: 60, uncommon: 28, rare: 10, legendary: 2 };
export const rarityLabels: Record<Rarity, PlainMessage> = {
  common: 'rarityCommon', uncommon: 'rarityUncommon', rare: 'rarityRare', legendary: 'rarityLegendary', seasonal: 'raritySeasonal',
};

export const hatIds = ['acorn', 'beanie', 'straw', 'beret', 'frog', 'mushroom', 'wizard', 'tophat', 'cloud', 'crown', 'sunrise', 'jobawi'] as const;
export type HatId = typeof hatIds[number];
export const hats: Record<HatId, { rarity: Rarity; label: PlainMessage }> = {
  acorn: { rarity: 'common', label: 'hatAcorn' },
  beanie: { rarity: 'common', label: 'hatBeanie' },
  straw: { rarity: 'common', label: 'hatStraw' },
  beret: { rarity: 'uncommon', label: 'hatBeret' },
  frog: { rarity: 'uncommon', label: 'hatFrog' },
  mushroom: { rarity: 'uncommon', label: 'hatMushroom' },
  wizard: { rarity: 'rare', label: 'hatWizard' },
  tophat: { rarity: 'rare', label: 'hatTopHat' },
  cloud: { rarity: 'legendary', label: 'hatCloud' },
  crown: { rarity: 'legendary', label: 'hatCrown' },
  sunrise: { rarity: 'seasonal', label: 'hatSunrise' },
  jobawi: { rarity: 'seasonal', label: 'hatJobawi' },
};
export const isHatId = (value: unknown): value is HatId => hatIds.some(id => id === value);

// 같은 모자가 겹치면 여분으로 모으고, 여분 세 개를 뽑기권 한 장으로 바꾼다.
export const sparesPerTicket = 3;
export const maxTickets = 99;
export const maxHatCount = 9999;
// 처음 여는 사람도 바로 한 번 뽑아 볼 수 있다.
export const welcomeTickets = 1;

export interface HatCloset {
  tickets: number;
  spares: number;
  owned: Partial<Record<HatId, number>>;
  worn?: Partial<Record<PetSpeciesId, HatId>>;
}

export function closetOf(state: Pick<PetState, 'hats'>): HatCloset {
  return state.hats ?? { tickets: welcomeTickets, spares: 0, owned: {} };
}

export function wornHat(state: Pick<PetState, 'hats'>, id: string): HatId | undefined {
  return isPetSpeciesId(id) ? state.hats?.worn?.[id] : undefined;
}

export function validHatCloset(value: unknown): value is HatCloset {
  if (!isRecord(value) || !isCounter(value.tickets) || value.tickets > maxTickets) return false;
  if (!isCounter(value.spares) || value.spares >= sparesPerTicket || !isRecord(value.owned)) return false;
  const hasWorn = Object.hasOwn(value, 'worn');
  if (Object.keys(value).length !== 3 + Number(hasWorn)) return false;
  const owned = value.owned;
  if (!Object.entries(owned).every(([id, count]) => isHatId(id) && isCounter(count) && count >= 1 && count <= maxHatCount)) return false;
  if (!hasWorn) return true;
  return isRecord(value.worn) && Object.entries(value.worn).every(([id, hat]) =>
    isPetSpeciesId(id) && isHatId(hat) && Object.hasOwn(owned, hat));
}

function hash(text: string) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  return h >>> 0;
}

// 요청 ID로 결과를 정한다. 같은 요청을 다시 보내도 같은 모자가 나온다.
export function rollHat(seed: string): HatId {
  const h = hash(seed + ':hat');
  let roll = h % 100, rarity: DrawRarity = 'common';
  for (const tier of rarities) {
    if (roll < rarityOdds[tier]) { rarity = tier; break; }
    roll -= rarityOdds[tier];
  }
  const pool = hatIds.filter(id => hats[id].rarity === rarity);
  return pool[Math.floor(h / 100) % pool.length]!;
}

export interface HatDraw { closet: HatCloset; hat: HatId; fresh: boolean; refunded: boolean }

// 뽑기권 한 장을 쓴다. 뽑기권이 없으면 undefined.
export function drawHat(closet: HatCloset, seed: string): HatDraw | undefined {
  if (closet.tickets < 1) return;
  const hat = rollHat(seed), count = closet.owned[hat] ?? 0, fresh = count === 0;
  let tickets = closet.tickets - 1, spares = closet.spares + (fresh ? 0 : 1);
  const refunded = spares >= sparesPerTicket;
  if (refunded) { spares = 0; tickets = Math.min(maxTickets, tickets + 1); }
  return {
    closet: { ...closet, tickets, spares, owned: { ...closet.owned, [hat]: Math.min(maxHatCount, count + 1) } },
    hat, fresh, refunded,
  };
}

export function grantTicket(state: PetState, count = 1): PetState {
  const closet = closetOf(state);
  return { ...state, hats: { ...closet, tickets: Math.min(maxTickets, closet.tickets + count) } };
}

// hat이 null이면 모자를 벗긴다. 가지지 않은 모자는 쓸 수 없다.
export function wearHat(closet: HatCloset, id: PetSpeciesId, hat: HatId | null): HatCloset | undefined {
  if (hat && !closet.owned[hat]) return;
  const worn = { ...closet.worn };
  if (hat) worn[id] = hat;
  else delete worn[id];
  const next: HatCloset = { tickets: closet.tickets, spares: closet.spares, owned: closet.owned };
  return Object.keys(worn).length ? { ...next, worn } : next;
}

// 저장 전후를 비교해 방금 나온 모자를 찾는다.
export function drawnHat(before: HatCloset, after: HatCloset): HatId | undefined {
  return hatIds.find(id => (after.owned[id] ?? 0) > (before.owned[id] ?? 0));
}

// 모자 하나를 모자장에 더한다. 복주머니 선물처럼 뽑기권을 쓰지 않을 때 쓴다.
export function giveHat(closet: HatCloset, hat: HatId): HatCloset {
  return { ...closet, owned: { ...closet.owned, [hat]: Math.min(maxHatCount, (closet.owned[hat] ?? 0) + 1) } };
}
