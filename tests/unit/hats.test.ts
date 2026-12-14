import { describe, expect, it } from 'vitest';
import { envelope, parseCommand, type Mutation } from '../../shared/contracts/commands';
import { createPetState, isPetState, type PetState } from '../../shared/contracts/state';
import { closetOf, drawHat, drawnHat, grantTicket, hatIds, hats, maxTickets, rarityOdds, rollHat, validHatCloset,
  wearHat, wornHat, type HatCloset } from '../../shared/contracts/hats';
import { projectCompanion } from '../../shared/contracts/companions';
import { createStateWriter } from '../../shared/storage/writer';

describe('모자 뽑기 규칙', () => {
  it('희귀도 확률의 합은 100이고, 많이 뽑으면 흔한 모자가 가장 많이 나온다', () => {
    expect(Object.values(rarityOdds).reduce((a, b) => a + b, 0)).toBe(100);
    const tally = { common: 0, uncommon: 0, rare: 0, legendary: 0, seasonal: 0 };
    for (let i = 0; i < 5000; i++) tally[hats[rollHat('seed-' + i)].rarity]++;
    expect(tally.common).toBeGreaterThan(2700);
    expect(tally.common).toBeLessThan(3300);
    expect(tally.legendary).toBeGreaterThan(40);
    expect(tally.legendary).toBeLessThan(180);
    expect(tally.uncommon).toBeGreaterThan(tally.rare);
    // 한정 모자를 뺀 모든 모자가 언젠가는 나오고, 한정 모자는 뽑기에서 나오지 않는다.
    expect(tally.seasonal).toBe(0);
    const seen = new Set(Array.from({ length: 5000 }, (_, i) => rollHat('seed-' + i)));
    expect([...seen].sort()).toEqual(hatIds.filter(id => hats[id].rarity !== 'seasonal').sort());
    expect(rollHat('same')).toBe(rollHat('same'));
  });
  it('처음에는 뽑기권 한 장이 있고, 뽑으면 한 장을 쓴다. 뽑기권이 없으면 뽑지 않는다', () => {
    const closet = closetOf(createPetState());
    expect(closet).toEqual({ tickets: 1, spares: 0, owned: {} });
    const draw = drawHat(closet, 'a')!;
    expect(draw).toMatchObject({ fresh: true, refunded: false });
    expect(draw.closet.tickets).toBe(0);
    expect(draw.closet.owned[draw.hat]).toBe(1);
    expect(drawnHat(closet, draw.closet)).toBe(draw.hat);
    expect(drawHat(draw.closet, 'b')).toBeUndefined();
  });
  it('겹친 모자 세 개는 뽑기권 한 장으로 돌려준다', () => {
    const hat = rollHat('x');
    let closet: HatCloset = { tickets: 3, spares: 0, owned: { [hat]: 1 } };
    const first = drawHat(closet, 'x')!;
    expect(first).toMatchObject({ fresh: false, refunded: false });
    expect(first.closet).toMatchObject({ tickets: 2, spares: 1 });
    closet = { ...first.closet, spares: 2 };
    const third = drawHat(closet, 'x')!;
    expect(third).toMatchObject({ refunded: true });
    expect(third.closet).toMatchObject({ tickets: 2, spares: 0 });
    expect(third.closet.owned[hat]).toBe(3);
  });
  it('가진 모자만 친구마다 따로 쓰고, 모자장 형식을 검사한다', () => {
    const closet: HatCloset = { tickets: 0, spares: 0, owned: { crown: 1 } };
    expect(wearHat(closet, 'kkogit', 'frog')).toBeUndefined();
    const worn = wearHat(closet, 'kkogit', 'crown')!;
    expect(worn.worn).toEqual({ kkogit: 'crown' });
    expect(wornHat({ hats: worn }, 'kkogit')).toBe('crown');
    expect(wornHat({ hats: worn }, 'nurung')).toBeUndefined();
    expect(wornHat({ hats: worn }, 'image-1')).toBeUndefined();
    expect(wearHat(worn, 'kkogit', null)).toEqual(closet);
    expect(validHatCloset(worn)).toBe(true);
    expect(validHatCloset({ ...worn, worn: { kkogit: 'frog' } })).toBe(false);
    expect(validHatCloset({ ...closet, spares: 3 })).toBe(false);
    expect(validHatCloset({ ...closet, tickets: maxTickets + 1 })).toBe(false);
    expect(validHatCloset({ ...closet, owned: { crown: 0 } })).toBe(false);
    expect(validHatCloset({ ...closet, extra: 1 })).toBe(false);
    expect(isPetState({ ...createPetState(), hats: worn })).toBe(true);
    expect(grantTicket({ ...createPetState(), hats: { ...closet, tickets: maxTickets } }).hats!.tickets).toBe(maxTickets);
  });
  it('모자 명령은 팝업에서만 받고 형식을 검사한다', () => {
    const base = { ...envelope, requestId: 'r', expectedPetId: 'pet', type: 'HAT' };
    expect(parseCommand({ ...base, payload: { action: 'draw' } }, 'popup')).toMatchObject({ type: 'HAT' });
    expect(parseCommand({ ...base, payload: { action: 'wear', speciesId: 'kkogit', hat: null } }, 'popup')).toMatchObject({ type: 'HAT' });
    expect(parseCommand({ ...base, payload: { action: 'wear', speciesId: 'kkogit', hat: 'cape' } }, 'popup')).toMatchObject({ code: 'VALIDATION_ERROR' });
    expect(parseCommand({ ...base, payload: { action: 'wear', speciesId: 'image-1', hat: 'crown' } }, 'popup')).toMatchObject({ code: 'VALIDATION_ERROR' });
    expect(parseCommand({ ...base, payload: { action: 'draw', n: 2 } }, 'popup')).toMatchObject({ code: 'VALIDATION_ERROR' });
    expect(parseCommand({ ...base, payload: { action: 'draw' } }, 'content')).toMatchObject({ code: 'FORBIDDEN' });
  });
});

describe('Background의 모자 처리', () => {
  it('뽑기권으로 뽑고, 가진 모자만 씌운다. 친구 정보에도 모자장이 함께 보인다', async () => {
    let state: PetState = createPetState();
    const run = createStateWriter({ read: async () => structuredClone(state), write: async next => {
      expect(isPetState(next)).toBe(true); state = structuredClone(next);
    } });
    const send = (payload: Extract<Mutation, { type: 'HAT' }>['payload']) =>
      run({ type: 'HAT', expectedPetId: state.pet.id, requestId: crypto.randomUUID(), payload } as Mutation);
    expect(await send({ action: 'draw' })).toMatchObject({ ok: true });
    const hat = hatIds.find(id => state.hats!.owned[id])!;
    expect(state.hats!.tickets).toBe(0);
    expect(await send({ action: 'draw' })).toMatchObject({ ok: false, code: 'CONFLICT' });
    const missing = hatIds.find(id => id !== hat)!;
    expect(await send({ action: 'wear', speciesId: 'pongdang', hat: missing })).toMatchObject({ ok: false, code: 'CONFLICT' });
    expect(await send({ action: 'wear', speciesId: 'pongdang', hat })).toMatchObject({ ok: true });
    expect(wornHat(projectCompanion(state, 'pongdang'), 'pongdang')).toBe(hat);
    expect(await send({ action: 'wear', speciesId: 'pongdang', hat: null })).toMatchObject({ ok: true });
    expect(state.hats!.worn).toBeUndefined();
  });
});
