import { expect, test } from '@playwright/test';
import { enableCat, withExtension } from './browser';

type Stored = { pet: { speciesId: string }; revision: number; hats?: { tickets: number; spares: number; owned: Record<string, number>; worn?: Record<string, string> } };
declare const chrome: { storage: { local: {
  get(key: string): Promise<Record<string, Stored>>; set(items: Record<string, Stored>): Promise<void>;
} } };

test('처음 받은 뽑기권으로 모자를 뽑고, 모은 모자를 친구에게 씌웠다 벗긴다', async () => {
  test.setTimeout(60_000);
  await withExtension(async context => {
    const page = context.pages()[0]!;
    await page.goto('http://reading.browser-pet.test:4187/basic');
    const popupUrl = await enableCat(context, page);
    const popup = await context.newPage();
    await popup.goto(popupUrl);
    await popup.getByRole('tab', { name: '모자', exact: true }).click();
    const panel = popup.getByRole('tabpanel', { name: '모자' });
    await expect(panel.getByRole('heading', { name: '모은 모자 0/12' })).toBeVisible();
    await expect(panel).toContainText('뽑기권 1장');
    await expect(panel.getByRole('listitem', { name: '아직 못 찾은 모자' })).toHaveCount(10);
    await expect(panel.getByRole('listitem', { name: '새해 복주머니에서만 나오는 모자' })).toHaveCount(2);

    await panel.getByRole('button', { name: '한 장 써서 뽑기' }).click();
    await expect(panel.locator('.hat-reveal')).toContainText('새 모자예요!');
    await expect(panel.getByRole('heading', { name: '모은 모자 1/12' })).toBeVisible();
    await expect(panel).toContainText('뽑기권 0장');
    await expect(panel.getByRole('button', { name: '한 장 써서 뽑기' })).toBeDisabled();

    // 뽑은 모자를 바로 씌우면 모자장 칸이 눌린 상태가 되고 저장소에도 남는다.
    await panel.getByRole('button', { name: /에게 씌우기$/ }).click();
    const slot = panel.locator('button.hat-slot[aria-pressed="true"]');
    await expect(slot).toHaveCount(1);
    await expect(panel).toContainText('쓰는 중');
    const worn = await popup.evaluate(async () => {
      const value = (await chrome.storage.local.get('browserPet.state'))['browserPet.state']!;
      return value.hats?.worn?.[value.pet.speciesId];
    });
    expect(worn).toBeTruthy();
    await slot.click();
    await expect(panel).toContainText('모자를 안 썼어요');
    await expect(panel.locator('button.hat-slot[aria-pressed="true"]')).toHaveCount(0);

    // 겹친 모자 셋이 뽑기권 한 장이 되는지는 저장소에 뽑기권과 여분을 넣어 확인한다.
    await popup.evaluate(async () => {
      const key = 'browserPet.state';
      const value = (await chrome.storage.local.get(key))[key]!;
      const owned = Object.fromEntries(['acorn', 'beanie', 'straw', 'beret', 'frog', 'mushroom', 'wizard', 'tophat', 'cloud', 'crown'].map(id => [id, 1]));
      value.hats = { tickets: 1, spares: 2, owned };
      value.revision += 1;
      await chrome.storage.local.set({ [key]: value });
    });
    await expect(panel.getByRole('heading', { name: '모은 모자 10/12' })).toBeVisible();
    await panel.getByRole('button', { name: '한 장 써서 뽑기' }).click();
    await expect(panel.locator('.hat-reveal')).toContainText('또 나왔어요.');
    await expect(panel.locator('.hat-reveal')).toContainText('겹친 모자 세 개가 뽑기권 한 장이 됐어요.');
    await expect(panel).toContainText('뽑기권 1장');
  });
});
