import { isImagePetId } from './image-pet';
import { mouseUnlockXp } from './keepsakes';
import type { AccessoryKind } from './photo-accessories';
import type { Cushion } from './room';
import type { PlainMessage } from '../i18n';

// 레벨은 저장하지 않고 친구마다 쌓인 경험치에서 계산한다. 원래 무료였던 것은 잠그지 않는다.
export const levelXp = [0, mouseUnlockXp, 25, 60, 120] as const;
export const maxLevel = levelXp.length;

export type Reward =
  | { level: number; kind: 'toy'; id: 'mouse'; label: PlainMessage }
  | { level: number; kind: 'cushion'; id: Cushion; label: PlainMessage }
  | { level: number; kind: 'accessory'; id: AccessoryKind; label: PlainMessage };

// 기본 세 친구는 방석과 장난감을, 사진 친구는 장식을 받는다.
export const signatureRewards: readonly Reward[] = [
  { level: 2, kind: 'toy', id: 'mouse', label: 'rewardMouse' },
  { level: 3, kind: 'cushion', id: 'strawberry', label: 'roomStrawberry' },
  { level: 4, kind: 'cushion', id: 'cloud', label: 'roomCloud' },
  { level: 5, kind: 'cushion', id: 'rainbow', label: 'roomRainbow' },
];
export const imageRewards: readonly Reward[] = [
  { level: 2, kind: 'accessory', id: 'daisyCrown', label: 'daisyCrown' },
  { level: 3, kind: 'accessory', id: 'plaidBowtie', label: 'plaidBowtie' },
  { level: 4, kind: 'accessory', id: 'partyHat', label: 'partyHat' },
  { level: 5, kind: 'accessory', id: 'goldCrown', label: 'goldCrown' },
];
export const rewardsFor = (speciesId: string) => isImagePetId(speciesId) ? imageRewards : signatureRewards;

export function levelOf(xp: number) {
  let level = 1;
  levelXp.forEach((need, i) => { if (xp >= need) level = i + 1; });
  return level;
}
// 다음 레벨이 없으면 undefined. progress는 지금 레벨 안에서 채운 비율이다.
export function levelProgress(xp: number) {
  const level = levelOf(xp);
  if (level >= maxLevel) return { level, progress: 1 };
  const from = levelXp[level - 1]!, to = levelXp[level]!;
  return { level, progress: (xp - from) / (to - from), next: to, left: to - xp };
}
export const cushionLevel = (cushion: Cushion) =>
  signatureRewards.find(reward => reward.kind === 'cushion' && reward.id === cushion)?.level ?? 1;
export const accessoryLevel = (kind: AccessoryKind) =>
  imageRewards.find(reward => reward.kind === 'accessory' && reward.id === kind)?.level ?? 1;
// 이번 보상으로 새로 열린 레벨과 보상을 알려 준다.
export function levelUp(speciesId: string, before: number, after: number) {
  const from = levelOf(before), to = levelOf(after);
  if (to <= from) return undefined;
  return { level: to, rewards: rewardsFor(speciesId).filter(reward => reward.level > from && reward.level <= to) };
}
