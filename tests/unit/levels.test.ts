import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createPetState, isPetState } from '../../shared/contracts/state';
import { accessoryLevel, cushionLevel, levelOf, levelProgress, levelUp, rewardsFor, imageRewards, signatureRewards } from '../../shared/contracts/levels';
import { accessoryKinds } from '../../shared/contracts/photo-accessories';
import { cushions } from '../../shared/contracts/room';
import type { Mutation } from '../../shared/contracts/commands';
import type { ImagePetId } from '../../shared/contracts/image-pet';
import { createStateWriter } from '../../shared/storage/writer';

const image = 'data:image/png;base64,' + readFileSync(new URL('../../public/icon/128.png', import.meta.url)).toString('base64');
const id: ImagePetId = 'image-12345678-1234-1234-1234-123456789abc';
afterEach(() => vi.unstubAllGlobals());

describe('레벨 계산', () => {
  it('경험치에서 레벨, 진행률과 남은 경험치를 계산한다', () => {
    expect([0, 6, 7, 24, 25, 59, 60, 119, 120, 9999].map(levelOf)).toEqual([1, 1, 2, 2, 3, 3, 4, 4, 5, 5]);
    expect(levelProgress(16)).toEqual({ level: 2, progress: 0.5, next: 25, left: 9 });
    expect(levelProgress(500)).toEqual({ level: 5, progress: 1 });
  });
  it('기본 친구는 장난감과 방석을, 사진 친구는 장식을 받고 기존 물건은 잠그지 않는다', () => {
    expect(rewardsFor('nurung')).toBe(signatureRewards);
    expect(rewardsFor(id)).toBe(imageRewards);
    expect(cushions.map(cushionLevel)).toEqual([1, 1, 1, 3, 4, 5]);
    expect(accessoryKinds.map(accessoryLevel)).toEqual([1, 1, 1, 1, 1, 2, 3, 4, 5]);
  });
  it('한 번에 여러 레벨을 넘으면 그 사이의 보상을 모두 알려 준다', () => {
    expect(levelUp('nurung', 5, 6)).toBeUndefined();
    expect(levelUp('nurung', 5, 7)).toMatchObject({ level: 2, rewards: [{ id: 'mouse' }] });
    expect(levelUp(id, 20, 61)?.rewards.map(r => r.id)).toEqual(['plaidBowtie', 'partyHat']);
  });
});

describe('보상 잠금', () => {
  function profile(xp: number) {
    vi.stubGlobal('createImageBitmap', vi.fn(async () => ({ width: 128, height: 128, close() {} })));
    let state = createPetState();
    state = { ...state, care: { ...state.care, xp } };
    const run = createStateWriter({ read: async () => structuredClone(state), write: async next => {
      expect(isPetState(next)).toBe(true); state = structuredClone(next);
    } });
    const target = () => ({ expectedPetId: state.pet.id, requestId: crypto.randomUUID() });
    return { run, target, read: () => state };
  }
  it('레벨이 모자라면 보상 방석을 거부하고 닿으면 허용한다', async () => {
    const low = profile(24);
    const cushion = (p: ReturnType<typeof profile>, c: 'strawberry' | 'apricot') =>
      p.run({ ...p.target(), type: 'ROOM_DECORATE', payload: { speciesId: p.read().pet.speciesId, cushion: c } } as Mutation);
    expect(await cushion(low, 'apricot')).toMatchObject({ ok: true });
    expect(await cushion(low, 'strawberry')).toMatchObject({ ok: false, code: 'VALIDATION_ERROR' });
    const high = profile(25);
    expect(await cushion(high, 'strawberry')).toMatchObject({ ok: true });
    expect(high.read().rooms?.[high.read().pet.speciesId as 'nurung']?.cushion).toBe('strawberry');
  });
  it('사진 친구의 보상 장식은 그 친구의 경험치로 판단한다', async () => {
    const p = profile(500);
    expect(await p.run({ ...p.target(), type: 'IMAGE_PET_ADD', payload: { id, name: '사진', image } } as Mutation)).toMatchObject({ ok: true });
    const dress = (kind: 'daisyCrown' | 'santaHat') => p.run({ ...p.target(), type: 'IMAGE_PET_LOOK',
      payload: { id, accessories: { head: { kind, x: 50, y: 22, width: 40, angle: 0 } } } } as Mutation);
    // 기본 친구의 경험치가 높아도 새 사진 친구는 Lv.1이다.
    expect(await dress('daisyCrown')).toMatchObject({ ok: false, code: 'VALIDATION_ERROR' });
    expect(await dress('santaHat')).toMatchObject({ ok: true });
  });
});
